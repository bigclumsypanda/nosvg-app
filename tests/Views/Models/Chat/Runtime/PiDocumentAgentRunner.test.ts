// @vitest-environment jsdom
import type { StreamFn } from "@earendil-works/pi-agent-core";
import { type Context, createModels, getCurrentSystemPrompt, getCurrentTools } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";

interface CapturedRequest
{
  readonly systemPrompt: string | undefined;
  readonly messages: Context["messages"];
  readonly toolNames: readonly string[];
}

function fakeRuntime(responses: Parameters<ReturnType<typeof fauxProvider>["setResponses"]>[0], captured: CapturedRequest[] = [], beforeResolve: Promise<void> = Promise.resolve()): PiModelRuntime
{
  const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: true, input: ["text", "image"] }] });
  const models = createModels();
  models.setProvider(faux.provider);
  faux.setResponses(responses);

  const streamFn: StreamFn = (model, context, options) => {
    captured.push({ systemPrompt: getCurrentSystemPrompt(context.messages), messages: [...context.messages], toolNames: getCurrentTools(context.messages).map((tool) => tool.name) });

    return models.streamSimple(model, context, options);
  };

  return {
    streamFn,
    resolveModel: async () => {
      await beforeResolve;

      return faux.getModel();
    },
    supportedThinkingLevels: () => ["off"],
    clampThinkingLevel: (_model, level) => level,
    thinkingBudgets: () => Promise.resolve(undefined),
  };
}

function assistantMessage(text: string): ChatAssistantMessage
{
  return {
    id: "assistant",
    role: "assistant",
    text,
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "document",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools: [],
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:01.000Z",
    updatedAt: "2026-01-01T00:00:01.000Z",
  };
}

async function fixture(project?: EditorProjectContext): Promise<{ bridge: MockNativeBridge; session: EditorSession; dispose: () => Promise<void> }>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const service = HomeServiceFactory.create(bridge, persistence);
  const session = service.workflows.createNewDocument({ width: 320, height: 180, units: "px" }, project ?? null);

  return {
    bridge,
    session,
    dispose: async () => {
      session.dispose();
      service.dispose();
      await persistence.close();
    },
  };
}

describe("PiDocumentAgentRunner", () => {
  it("runs a mutating tool through the real document engine and reports revision metadata", async () => {
    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("create_layer", { name: "Square", svg: '<rect id="sq" width="10" height="10"/>', parameters: [] })),
      fauxAssistantMessage("Created the square."),
    ]);

    const { bridge, session, dispose } = await fixture();
    let projectResourceLookups = 0;

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
      getProjectAgentResources: () => {
        projectResourceLookups += 1;

        return Promise.resolve(null);
      },
    });

    const events: NoSvgAgentEvent[] = [];
    const revisionBefore = session.engine.revision;

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Add a small square.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    const revisionEvents = events.filter((event) => event.type === "document-revision-changed");

    expect(events.some((event) => event.type === "generation-started")).toBe(true);
    expect(events.some((event) => event.type === "tool-result" && event.category === "mutation")).toBe(true);
    expect(revisionEvents).toHaveLength(1);
    expect(session.engine.revision).toBe(revisionBefore + 1);
    expect(outcome.result.outcome).toBe("completed");
    expect(outcome.result.committedOperationIds).toHaveLength(1);
    expect(outcome.result.finalText).toContain("Created the square.");
    expect(projectResourceLookups).toBe(1);

    await dispose();
  });

  it("keeps the cacheable prefix stable across turns and carries per-turn state in the newest message", async () => {
    const captured: CapturedRequest[] = [];

    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("create_layer", {
        name: "Door",
        svg: '<g><rect id="door-body" width="10" height="20" fill="#8B4513"/></g>',
        parameters: [{ id: "door-color", name: "Door", kind: "color", element: "door-body" }],
        baseRevision: 99,
        operation_id: "x",
      })),
      fauxAssistantMessage("Drew the door."),
      fauxAssistantMessage("Nothing to change."),
    ], captured);

    const { bridge, session, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
    });

    const baseRequest = {
      chatId: "chat-1",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      signal: new AbortController().signal,
      onEvent: () => undefined,
    };

    const first = await runner.runTurn({ ...baseRequest, prompt: "Draw a door.", history: [] });

    await runner.runTurn({
      ...baseRequest,
      prompt: "Thanks.",
      history: [
        { id: "u1", role: "user", text: "Draw a door.", attachments: [], createdAt: "2026-01-01T00:00:00.000Z" },
        { ...assistantMessage("Drew the door."), id: "a1" },
      ],
    });

    expect(first.result.committedOperationIds).toHaveLength(1);
    expect(captured).toHaveLength(3);

    const [firstTurn, , secondTurn] = captured;
    expect(secondTurn?.systemPrompt).toBe(firstTurn?.systemPrompt);
    expect(secondTurn?.toolNames).toEqual(firstTurn?.toolNames);
    expect(firstTurn?.systemPrompt).not.toContain("revision");

    const newest = secondTurn?.messages.at(-1);
    const newestText = newest?.role === "user" && Array.isArray(newest.content) ? newest.content.map((part) => part.type === "text" ? part.text : "").join("") : "";
    expect(newestText).toContain("<turn-context>");
    expect(newestText).toContain("Door (");
    expect(newestText.endsWith("Thanks.")).toBe(true);
    expect(secondTurn?.messages.slice(0, 3).map((message) => message.role)).toEqual(["system", "user", "assistant"]);

    await dispose();
  });

  it("registers virtual skill tools only for project documents", async () => {
    const piModelRuntime = fakeRuntime([
      fauxAssistantMessage(fauxToolCall("load_skill", { name: "icon-design" })),
      fauxAssistantMessage("Used the skill."),
    ]);

    const project: EditorProjectContext = { id: "project-1", name: "Icons" };
    const { bridge, session, dispose } = await fixture(project);
    let requestedProjectId: string | null = null;

    const resources: AgentProjectResources = {
      instructions: "Project guidance.",
      skills: [{ name: "icon-design", description: "Designs icons." }],
      loadSkill: (name) => Promise.resolve(name === "icon-design" ? { name, description: "Designs icons.", body: "Skill body.", resources: [] } : null),
      readSkillResource: () => Promise.resolve(null),
      references: null,
    };

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
      getProjectAgentResources: (projectId) => {
        requestedProjectId = projectId;

        return Promise.resolve(resources);
      },
    });

    const events: NoSvgAgentEvent[] = [];

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "Use the icon skill.",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event),
    });

    expect(requestedProjectId).toBe(session.metadata.project?.id);
    expect(events.some((event) => event.type === "tool-result" && event.toolName === "load_skill")).toBe(true);
    expect(outcome.result.finalText).toContain("Used the skill.");

    await dispose();
  });

  it("refuses to run without an open document", async () => {
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("unused")]);
    const { bridge, session, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => null,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
    });

    await expect(runner.runTurn({
      chatId: "chat-1",
      prompt: "hi",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: () => undefined,
    })).rejects.toThrow("no document is open");

    await dispose();
    void session;
  });

  it("does not start a provider request when the turn is already aborted", async () => {
    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("never seen")], captured);
    const { bridge, session, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
    });

    const controller = new AbortController();
    controller.abort();

    const outcome = await runner.runTurn({
      chatId: "chat-1",
      prompt: "hi",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: controller.signal,
      onEvent: () => undefined,
    });

    expect(captured).toHaveLength(0);
    expect(outcome.result.outcome).toBe("cancelled");

    await dispose();
  });

  it("cancels a turn when context switches during model resolution", async () => {
    let releaseResolution = (): void => undefined;

    const resolutionGate = new Promise<void>((resolve) => {
      releaseResolution = resolve;
    });

    const captured: CapturedRequest[] = [];
    const piModelRuntime = fakeRuntime([fauxAssistantMessage("never seen")], captured, resolutionGate);
    const { bridge, session, dispose } = await fixture();

    const runner = createDocumentAgentRuntime({
      bridge,
      piModelRuntime,
      getSession: () => session,
      getSelectedLayerIds: () => [],
      getScopedRunContext: () => null,
    });

    const running = runner.runTurn({
      chatId: "chat-1",
      prompt: "hi",
      profileId: "profile-1",
      modelId: "faux-model",
      reasoningEffort: null,
      images: [],
      history: [],
      signal: new AbortController().signal,
      onEvent: () => undefined,
    });

    await Promise.resolve();
    runner.switchContext(null);
    releaseResolution();
    const outcome = await running;

    expect(captured).toHaveLength(0);
    expect(outcome.result.outcome).toBe("cancelled");

    await dispose();
  });
});
