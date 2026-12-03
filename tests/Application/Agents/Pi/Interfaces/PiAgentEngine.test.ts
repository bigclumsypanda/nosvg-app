import type { AgentTool, StreamFn } from "@earendil-works/pi-agent-core";
import { createModels } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxText, fauxThinking, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { PiAgentRunEvent } from "@/Application/Agents/Pi/Interfaces/PiAgentRunEvent";
import type { PiAgentRunRequest } from "@/Application/Agents/Pi/Interfaces/PiAgentRunRequest";
import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";

type ResponseStep = Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0][number];

interface HarnessOptions
{
  readonly tools?: readonly AgentTool[];
  readonly allowedToolNames?: ReadonlySet<string>;
  readonly maxSteps?: number;
}

interface Harness
{
  run(overrides?: Partial<PiAgentRunRequest>): Promise<PiAgentRunEvent[]>;
  iterate(overrides?: Partial<PiAgentRunRequest>): AsyncIterable<PiAgentRunEvent>;
  readonly captured: { sessionId?: string; thinkingLevel?: string; modelId?: string };
}

function createHarness(script: readonly ResponseStep[], options: HarnessOptions = {}): Harness
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses([...script]);
  const captured: Harness["captured"] = {};

  const streamFn: StreamFn = (model, context, streamOptions) => {
    captured.modelId = model.id;
    captured.thinkingLevel = streamOptions?.reasoning;

    if (streamOptions?.sessionId !== undefined) {
      captured.sessionId = streamOptions.sessionId;
    }

    return models.streamSimple(model, context, streamOptions);
  };

  const engine = PiAgentEngineFactory.create({
    streamFn,
    now: () => 1000,
    ...(options.allowedToolNames === undefined ? {} : { allowedToolNames: options.allowedToolNames }),
    ...(options.maxSteps === undefined ? {} : { maxSteps: options.maxSteps }),
  });

  const buildRequest = (overrides: Partial<PiAgentRunRequest>): PiAgentRunRequest => ({
    systemPrompt: "You are a helpful assistant.",
    history: [],
    prompt: "Hello",
    images: [],
    model: faux.getModel(),
    thinkingLevel: "off",
    tools: [...(options.tools ?? [])],
    ...overrides,
  });

  const run = async (overrides: Partial<PiAgentRunRequest> = {}): Promise<PiAgentRunEvent[]> => {
    const events: PiAgentRunEvent[] = [];

    for await (const event of engine.run(buildRequest(overrides))) {
      events.push(event);
    }

    return events;
  };

  return { run, iterate: (overrides = {}) => engine.run(buildRequest(overrides)), captured };
}

function textTool(name: string, onExecute: (toolCallId: string) => void): AgentTool
{
  return {
    name,
    label: name,
    description: name,
    parameters: { type: "object", properties: { value: { type: "string" } } },
    execute: (toolCallId) => {
      onExecute(toolCallId);

      return Promise.resolve({ content: [{ type: "text", text: `${name}:ok` }], details: {} });
    },
  };
}

function deltas(events: readonly PiAgentRunEvent[], type: "text-delta" | "reasoning-delta"): string
{
  return events
    .filter((event): event is Extract<PiAgentRunEvent, { type: typeof type }> => event.type === type)
    .map((event) => event.delta)
    .join("");
}

describe("PiAgentEngine", () => {
  it("streams a simple answer and completes", async () => {
    const harness = createHarness([fauxAssistantMessage("Hello world")]);
    const events = await harness.run();

    expect(events[0]).toEqual({ type: "started" });
    expect(deltas(events, "text-delta")).toBe("Hello world");
    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "completed", steps: 1, toolCalls: 0, truncated: false });
  });

  it("keeps text and reasoning on separate channels", async () => {
    const harness = createHarness([fauxAssistantMessage([fauxThinking("thinking-something"), fauxText("the answer")])]);
    const events = await harness.run();

    expect(deltas(events, "reasoning-delta")).toContain("thinking-something");
    expect(deltas(events, "text-delta")).toBe("the answer");
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "the answer" });
  });

  it("executes a read-only tool call and continues", async () => {
    const executed: string[] = [];
    const harness = createHarness([fauxAssistantMessage(fauxToolCall("read_x", { value: "a" })), fauxAssistantMessage("done")], { tools: [textTool("read_x", (id) => executed.push(id))] });
    const events = await harness.run();

    expect(executed).toHaveLength(1);
    expect(events.filter((event) => event.type === "tool-start")).toHaveLength(1);
    expect(events.filter((event) => event.type === "tool-end")).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "done", steps: 2, toolCalls: 1 });

    const replay = events.find((event) => event.type === "replay");

    expect(replay?.type === "replay" ? replay.replay.messages.map((message) => message["role"]) : []).toEqual(["user", "assistant", "toolResult", "assistant"]);
  });

  it("executes multiple parallel tool calls from one assistant message", async () => {
    const executed: string[] = [];

    const harness = createHarness([
      fauxAssistantMessage([
        fauxToolCall("read_a", {}, { id: "call-a" }),
        fauxToolCall("read_b", {}, { id: "call-b" }),
      ]),
      fauxAssistantMessage("both done"),
    ], {
      tools: [
        textTool("read_a", () => executed.push("a")),
        textTool("read_b", () => executed.push("b")),
      ],
    });

    const events = await harness.run();

    expect(executed.sort()).toEqual(["a", "b"]);
    expect(events.filter((event) => event.type === "tool-end")).toHaveLength(2);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "both done", toolCalls: 2 });
  });

  it("requests one final response when the provider stops silently after tools", async () => {
    const executed: string[] = [];

    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(""),
      fauxAssistantMessage("final summary"),
    ], { tools: [textTool("read_x", () => executed.push("read"))] });

    const events = await harness.run();

    expect(executed).toEqual(["read"]);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "final summary", steps: 3, toolCalls: 1 });
  });

  it("requests one final response when the provider only reasons after tools", async () => {
    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(fauxThinking("internal summary")),
      fauxAssistantMessage("final summary"),
    ], { tools: [textTool("read_x", () => undefined)] });

    const events = await harness.run();

    expect(deltas(events, "reasoning-delta")).toContain("internal summary");
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "final summary", steps: 3, toolCalls: 1 });
  });

  it("propagates a tool error without crashing the run", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: {} },
      execute: () => Promise.reject(new Error("tool exploded")),
    };

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("explode", {})), fauxAssistantMessage("recovered")], { tools: [failing] });
    const events = await harness.run();
    const toolEnd = events.find((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(toolEnd?.isError).toBe(true);
    expect(events.at(-1)).toMatchObject({ type: "completed", text: "recovered" });
  });

  it("hints on a repeated failing call and stops the run on the third identical failure", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: { value: { type: "number" } } },
      execute: () => Promise.reject(new Error("value is invalid")),
    };

    const repeated = fauxAssistantMessage(fauxToolCall("explode", { value: 0 }));
    const harness = createHarness([repeated, repeated, repeated, fauxAssistantMessage("never reached")], { tools: [failing] });
    const events = await harness.run();
    const errors = events.filter((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(errors).toHaveLength(3);
    expect(errors[0]?.output ?? "").not.toContain("already made this exact call");
    expect(errors[1]?.output ?? "").toContain("already made this exact call");
    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "step-limit", steps: 3 });
    expect(events.at(-1)).toHaveProperty("stopMessage");
  });

  it("does not stop when a failing call changes its arguments", async () => {
    const failing: AgentTool = {
      name: "explode",
      label: "explode",
      description: "always fails",
      parameters: { type: "object", properties: { value: { type: "number" } } },
      execute: () => Promise.reject(new Error("value is invalid")),
    };

    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("explode", { value: 1 })),
      fauxAssistantMessage(fauxToolCall("explode", { value: 2 })),
      fauxAssistantMessage(fauxToolCall("explode", { value: 3 })),
      fauxAssistantMessage("gave up politely"),
    ], { tools: [failing] });

    const events = await harness.run();

    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "completed", text: "gave up politely" });
  });

  it("blocks a tool call that is not in the allowed set", async () => {
    const executed: string[] = [];

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("smuggled", {})), fauxAssistantMessage("blocked")], {
      tools: [textTool("smuggled", () => executed.push("smuggled"))],
      allowedToolNames: new Set(["read_x"]),
    });

    const events = await harness.run();
    const toolEnd = events.find((event): event is Extract<PiAgentRunEvent, { type: "tool-end" }> => event.type === "tool-end");

    expect(executed).toHaveLength(0);
    expect(toolEnd?.isError).toBe(true);
  });

  it("stops at the step limit and reports it", async () => {
    const harness = createHarness([
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(fauxToolCall("read_x", {})),
      fauxAssistantMessage(fauxToolCall("read_x", {})),
    ], { tools: [textTool("read_x", () => undefined)], maxSteps: 1 });

    const events = await harness.run();

    expect(events.at(-1)).toMatchObject({ type: "completed", outcome: "step-limit", steps: 1 });
  });

  it("cancels before the model streams when the signal is already aborted", async () => {
    const harness = createHarness([fauxAssistantMessage("never seen")]);
    const controller = new AbortController();
    controller.abort();
    const events = await harness.run({ abortSignal: controller.signal });

    expect(events).toEqual([{ type: "cancelled", text: "", steps: 0, toolCalls: 0 }]);
  });

  it("cancels while a tool is pending and releases it", async () => {
    let markStarted: () => void = () => undefined;

    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });

    const pendingTool: AgentTool = {
      name: "slow",
      label: "slow",
      description: "waits until aborted",
      parameters: { type: "object", properties: {} },
      execute: (_id, _params, signal) => {
        markStarted();

        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
      },
    };

    const harness = createHarness([fauxAssistantMessage(fauxToolCall("slow", {})), fauxAssistantMessage("should be aborted")], { tools: [pendingTool] });
    const controller = new AbortController();
    const events: PiAgentRunEvent[] = [];

    const running = (async () => {
      for await (const event of harness.iterate({ abortSignal: controller.signal })) {
        events.push(event);
      }
    })();

    await started;
    controller.abort();
    await running;

    expect(events.at(-1)).toMatchObject({ type: "cancelled" });
  });

  it("propagates a stable sessionId to the provider stream", async () => {
    const harness = createHarness([fauxAssistantMessage("cached")]);
    await harness.run({ sessionId: "document:doc-1/chat:chat-1" });

    expect(harness.captured.sessionId).toBe("document:doc-1/chat:chat-1");
  });

  it("forwards the selected thinking level to the provider", async () => {
    const harness = createHarness([fauxAssistantMessage("thoughtful")]);
    await harness.run({ thinkingLevel: "high" });

    expect(harness.captured.thinkingLevel).toBe("high");
  });
});
