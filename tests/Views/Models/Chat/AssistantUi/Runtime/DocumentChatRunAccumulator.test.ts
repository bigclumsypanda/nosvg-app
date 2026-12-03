import { describe, expect, it } from "vitest";

import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import { DocumentChatRunAccumulator } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatRunAccumulator";

const IDENTITY = { documentId: "doc-1", chatId: "chat-1", profileId: "p1", modelId: "m1" };

function base(): Omit<NoSvgAgentEvent, "type">
{
  return {
    agentId: "nosvg-svg-editor",
    mode: "svg-editor",
    contextKey: "document:doc-1/chat:chat-1",
    turnId: "turn-1",
  };
}

function text(event: string): NoSvgAgentEvent
{
  return { ...base(), type: "text-delta", stepNumber: 1, delta: event };
}

function reasoning(delta: string): NoSvgAgentEvent
{
  return { ...base(), type: "reasoning-delta", stepNumber: 1, delta };
}

describe("DocumentChatRunAccumulator", () => {
  it("merges streamed text deltas into one cumulative part", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply(text("he"));
    const result = accumulator.apply(text("llo"));

    expect(result.content).toHaveLength(1);
    expect(result.content?.[0]).toMatchObject({ type: "text", text: "hello" });
  });

  it("keeps reasoning and text as separate ordered parts", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply({ ...base(), type: "reasoning-delta", stepNumber: 1, delta: "why" });
    const result = accumulator.apply(text("answer"));

    expect(result.content?.map((part) => part.type)).toEqual(["reasoning", "text"]);
  });

  it("shows long reasoning in full without a length marker", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);
    const chunk = "thinking step by step. ".repeat(100);
    let result = accumulator.apply(reasoning(chunk));

    for (let index = 0; index < 40; index++) {
      result = accumulator.apply(reasoning(chunk));
    }

    expect(result.content?.[0]).toMatchObject({ type: "reasoning", text: chunk.repeat(41) });
  });

  it("folds a burst of events into one snapshot equal to applying them one by one", () => {
    const burst = [reasoning("plan"), reasoning(" more"), text("he"), text("llo")];
    const oneByOne = new DocumentChatRunAccumulator(IDENTITY);
    let expected = oneByOne.apply(burst[0] ?? text(""));

    for (const event of burst.slice(1)) {
      expected = oneByOne.apply(event);
    }

    const batched = new DocumentChatRunAccumulator(IDENTITY).applyAll(burst);

    expect(batched.content).toEqual(expected.content);
    expect(batched.content).toMatchObject([{ type: "reasoning", text: "plan more" }, { type: "text", text: "hello" }]);
  });

  it("neutralizes unsafe content split across streamed deltas", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply(text("look <sv"));
    const result = accumulator.apply(text('g viewBox="0 0 1 1"><path d="M0 0"/></svg> done'));
    const part = result.content?.[0];

    expect(part?.type === "text" ? part.text : "").not.toContain("<svg");
  });

  it("renders a remote MCP tool call as a generic fallback tool part", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply({ ...base(), type: "tool-requested", stepNumber: 1, toolName: "mcp_tracker_list_tasks", toolCallId: "mcp-1", input: '{"q":"x"}' });
    accumulator.apply({ ...base(), type: "tool-execution-started", stepNumber: 1, toolName: "mcp_tracker_list_tasks", toolCallId: "mcp-1" });

    const result = accumulator.apply({
      ...base(),
      type: "tool-result",
      stepNumber: 1,
      toolName: "mcp_tracker_list_tasks",
      toolCallId: "mcp-1",
      category: "read",
      durationMs: 0,
      summary: "Tracker: list_tasks",
      output: "ok",
    });

    expect(result.content).toHaveLength(1);

    expect(result.content?.[0]).toMatchObject({
      type: "tool-call",
      toolName: "mcp_tracker_list_tasks",
      args: { q: "x" },
      result: "ok",
      artifact: { tool: { kind: "read" } },
    });
  });

  it("shows a streamed tool call before execution and reuses the same part at execution", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    const streamed = accumulator.apply({ ...base(), type: "tool-call-delta", stepNumber: 1, toolName: "read_document", toolCallId: "call-9", input: '{"layerId":"x"' });
    expect(streamed.content).toHaveLength(1);
    expect(streamed.content?.[0]).toMatchObject({ type: "tool-call", toolName: "read_document", toolCallId: "call-9" });
    expect(streamed.content?.[0]).not.toHaveProperty("result");

    accumulator.apply({ ...base(), type: "tool-requested", stepNumber: 1, toolName: "read_document", toolCallId: "call-9", input: '{"layerId":"x"}' });
    accumulator.apply({ ...base(), type: "tool-execution-started", stepNumber: 1, toolName: "read_document", toolCallId: "call-9" });

    const settled = accumulator.apply({
      ...base(),
      type: "tool-result",
      stepNumber: 1,
      toolName: "read_document",
      toolCallId: "call-9",
      category: "read",
      durationMs: 3,
      summary: "read layer x",
    });

    expect(settled.content).toHaveLength(1);
    expect(settled.content?.[0]).toMatchObject({ type: "tool-call", toolCallId: "call-9", result: "read layer x" });
  });

  it("updates one tool-call part across requested/result and records commits", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply({ ...base(), type: "tool-requested", stepNumber: 1, toolName: "update_layer_attributes", toolCallId: "call-1", input: "{}" });

    accumulator.apply({
      ...base(),
      type: "tool-result",
      stepNumber: 1,
      toolName: "update_layer_attributes",
      toolCallId: "call-1",
      category: "mutation",
      durationMs: 5,
      summary: "recolored",
    });

    const result = accumulator.apply({
      ...base(),
      type: "document-revision-changed",
      toolName: "update_layer_attributes",
      operationId: "op-1",
      previousRevision: 1,
      revision: 2,
      affectedIds: ["layer-a"],
    });

    const parts = result.content ?? [];

    expect(parts).toHaveLength(1);
    const tool = parts[0] as Extract<(typeof parts)[number], { type: "tool-call" }>;

    expect(tool.toolCallId).toBe("call-1");
    expect(tool.artifact).toMatchObject({ tool: { operationId: "op-1", revision: 2, affectedIds: ["layer-a"] } });
    expect(tool.isError).toBe(false);
    const custom = result.metadata?.custom?.["nosvg"] as { assistant?: { committedOperationIds: readonly string[] } } | undefined;

    expect(custom?.assistant?.committedOperationIds).toEqual(["op-1"]);
  });

  it("puts a commit on the call that made it, not on an earlier attempt of the same tool that failed", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);
    const call = { ...base(), stepNumber: 1, toolName: "import_trace" };

    accumulator.apply({ ...call, type: "tool-requested", toolCallId: "call-1", input: "{}" });
    accumulator.apply({ ...call, type: "tool-result", toolCallId: "call-1", category: "error", durationMs: 1, message: "groups lie above and below each other" });
    accumulator.apply({ ...call, type: "tool-requested", toolCallId: "call-2", input: "{}" });
    accumulator.apply({ ...call, type: "tool-execution-started", toolCallId: "call-2" });

    const result = accumulator.apply({ ...base(), type: "document-revision-changed", toolName: "import_trace", operationId: "op-2", previousRevision: 1, revision: 2, summary: "Added the apple" });
    const tools = (result.content ?? []).filter((part) => part.type === "tool-call");

    expect(tools.map((part) => [part.toolCallId, (part.artifact as { tool?: { operationId: string | null } } | undefined)?.tool?.operationId])).toEqual([["call-1", null], ["call-2", "op-2"]]);
  });

  it("keeps the rendered layer preview and publishes provider token usage", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    accumulator.apply({ ...base(), type: "tool-requested", stepNumber: 1, toolName: "render_layer", toolCallId: "render-1" });

    const rendered = accumulator.apply({
      ...base(),
      type: "tool-result",
      stepNumber: 1,
      toolName: "render_layer",
      toolCallId: "render-1",
      category: "read",
      durationMs: 8,
      preview: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 320, height: 180, layerId: "hero" },
    });

    expect(rendered.content?.[0]).toMatchObject({
      type: "tool-call",
      artifact: { tool: { preview: { layerId: "hero", width: 320, height: 180 } } },
    });

    const completed = accumulator.apply({
      ...base(),
      type: "generation-completed",
      outcome: "completed",
      finalText: "",
      steps: 1,
      toolCalls: 1,
      inputTokens: 1_200,
      outputTokens: 80,
    });

    expect(completed.metadata?.custom?.["usage"]).toEqual({ inputTokens: 1_200, outputTokens: 80, totalTokens: 1_280 });
  });

  it("marks cancelled turns and provider errors terminally", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);
    const cancelled = accumulator.apply({ ...base(), type: "cancelled", committedOperationIds: ["op-9"] });

    expect(cancelled.status).toMatchObject({ type: "incomplete", reason: "cancelled" });

    const diagnostic: ProviderErrorDiagnostic = {
      message: "auth failed",
      code: "authentication",
      retryable: false,
      requestHeaders: {},
    };

    const failed = accumulator.apply({ ...base(), type: "provider-error", diagnostic });

    expect(failed.status).toMatchObject({ type: "incomplete", reason: "error" });
    const custom = failed.metadata?.custom?.["nosvg"] as { assistant?: { error: ProviderErrorDiagnostic | null } } | undefined;

    expect(custom?.assistant?.error?.message).toBe("auth failed");
  });

  it("folds the runner result into the final message state", () => {
    const accumulator = new DocumentChatRunAccumulator(IDENTITY);

    const result: NoSvgAgentRunResult = {
      outcome: "completed",
      finalText: "final answer",
      steps: [],
      committedOperationIds: ["op-2"],
      eventsDelivered: 1,
      truncated: true,
    };

    const runResult = accumulator.finish(result);
    const custom = runResult.metadata?.custom?.["nosvg"] as { assistant?: { committedOperationIds: readonly string[]; truncated: boolean } } | undefined;

    expect(runResult.content?.[0]).toMatchObject({ type: "text", text: "final answer" });
    expect(runResult.status).toMatchObject({ type: "complete" });
    expect(custom?.assistant?.committedOperationIds).toEqual(["op-2"]);
    expect(custom?.assistant?.truncated).toBe(true);
  });
});
