import { describe, expect, it } from "vitest";

import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import { PiTurnEventHandler } from "@/Views/Models/Chat/Runtime/PiTurnEventHandler";

function fixture(): { handler: PiTurnEventHandler; events: NoSvgAgentEvent[] }
{
  const events: NoSvgAgentEvent[] = [];

  const handler = new PiTurnEventHandler({
    base: { agentId: "svg-editor", mode: "svg-editor", contextKey: "doc-1:chat-1", turnId: "turn-1" },
    stepLimit: 12,
    profileId: "profile-1",
    modelId: "model-1",
    emit: (event) => events.push(event),
  });

  return { handler, events };
}

describe("PiTurnEventHandler", () => {
  it("accumulates per-step text deltas and the aggregate final text", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "started" });
    handler.handle({ type: "text-delta", delta: "Hel" });
    handler.handle({ type: "text-delta", delta: "lo" });

    expect(handler.finalText).toBe("Hello");
    expect(handler.stepTextByStep.get(1)).toBe("Hello");
    expect(events.map((event) => event.type)).toEqual(["generation-started", "text-delta", "text-delta"]);
  });

  it("advances the current step only after a tool call is recorded", () => {
    const { handler } = fixture();
    handler.handle({ type: "text-delta", delta: "before" });
    expect(handler.currentStep()).toBe(1);

    handler.recordToolCall({ toolName: "read_document", toolCallId: "call-1", category: "read", durationMs: 5, stepNumber: 1 });
    expect(handler.currentStep()).toBe(2);

    handler.handle({ type: "text-delta", delta: "after" });
    expect(handler.stepTextByStep.get(2)).toBe("after");
  });

  it("emits chat tool activity for a namespaced remote MCP tool call declared read-only", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-start", toolCallId: "mcp-1", toolName: "mcp_tracker_list_tasks", input: '{"q":"x"}' });
    handler.handle({ type: "tool-end", toolCallId: "mcp-1", toolName: "mcp_tracker_list_tasks", isError: false, output: "ok", summary: "Tracker: list_tasks", mcpReadOnly: true });

    expect(events.map((event) => event.type)).toEqual(["tool-requested", "tool-execution-started", "tool-result"]);
    expect(events[0]).toMatchObject({ type: "tool-requested", toolName: "mcp_tracker_list_tasks", input: '{"q":"x"}' });
    expect(events[2]).toMatchObject({ type: "tool-result", category: "read", summary: "Tracker: list_tasks", output: "ok" });
  });

  it("categorizes a remote MCP tool call as a mutation when the server declares no readOnlyHint", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-start", toolCallId: "mcp-1", toolName: "mcp_tracker_delete_task" });
    handler.handle({ type: "tool-end", toolCallId: "mcp-1", toolName: "mcp_tracker_delete_task", isError: false, output: "ok" });

    expect(events[2]).toMatchObject({ type: "tool-result", category: "mutation" });
  });

  it("measures the elapsed time between a remote MCP tool's start and end events", async () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-start", toolCallId: "mcp-1", toolName: "mcp_tracker_list_tasks" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    handler.handle({ type: "tool-end", toolCallId: "mcp-1", toolName: "mcp_tracker_list_tasks", isError: false, mcpReadOnly: true });

    const result = events[2];
    expect(result?.type === "tool-result" && result.durationMs).toBeGreaterThan(0);
  });

  it("turns a failed remote MCP tool into a chat tool error", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-end", toolCallId: "mcp-1", toolName: "mcp_tracker_bad", isError: true, output: "boom" });

    expect(events[0]).toMatchObject({ type: "tool-result", category: "error", message: "boom" });
  });

  it("ignores non-MCP tool events so the document executor stays the only emitter", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-start", toolCallId: "c1", toolName: "get_layer" });
    handler.handle({ type: "tool-end", toolCallId: "c1", toolName: "get_layer", isError: false });

    expect(events).toEqual([]);
  });

  it("emits a tool-call-delta while the model is still generating the call", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-call-delta", toolCallId: "call-1", toolName: "read_document", input: '{"layerId":"x"' });

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      type: "tool-call-delta",
      stepNumber: 1,
      toolName: "read_document",
      toolCallId: "call-1",
      input: '{"layerId":"x"',
    });
  });

  it("deduplicates committed operation ids and reports them on cancellation", () => {
    const { handler, events } = fixture();
    handler.recordCommittedOperation("op-1");
    handler.recordCommittedOperation("op-1");
    handler.recordCommittedOperation("op-2");
    handler.handle({ type: "cancelled", text: "", steps: 1, toolCalls: 0 });

    expect(handler.committedOperationIds).toEqual(["op-1", "op-2"]);
    const cancelled = events.find((event) => event.type === "cancelled");
    expect(cancelled).toMatchObject({ type: "cancelled", committedOperationIds: ["op-1", "op-2"] });
  });

  it("maps a step-limit completion to the outcome, truncation flag and a guidance message", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "completed", outcome: "step-limit", text: "partial", steps: 12, toolCalls: 3, truncated: true, inputTokens: 4_000, outputTokens: 500 });

    expect(handler.outcome).toBe("step-limit");
    expect(handler.truncated).toBe(true);
    expect(handler.finalText).toBe("partial");
    const completed = events.find((event) => event.type === "generation-completed");
    expect(completed?.type === "generation-completed" && completed.truncated).toBe(true);
    expect(completed?.type === "generation-completed" && completed.message).toContain("step limit");
    expect(completed).toMatchObject({ inputTokens: 4_000, outputTokens: 500 });
  });

  it("normalizes both a Pi-reported error event and a thrown error into the same failure shape", () => {
    const viaEvent = fixture();
    viaEvent.handler.handle({ type: "error", category: "internal", message: "boom", retryable: false });
    expect(viaEvent.handler.outcome).toBe("error");
    expect(viaEvent.handler.failureMessage).not.toBeNull();
    expect(viaEvent.events.some((event) => event.type === "provider-error")).toBe(true);

    const viaThrow = fixture();
    viaThrow.handler.handleFatalError(new Error("network down"));
    expect(viaThrow.handler.outcome).toBe("error");
    expect(viaThrow.handler.failureMessage).not.toBeNull();
    expect(viaThrow.events.some((event) => event.type === "provider-error")).toBe(true);
  });

  it("ignores tool-start/tool-end lifecycle events (handled by the executor, not the translator)", () => {
    const { handler, events } = fixture();
    handler.handle({ type: "tool-start", toolCallId: "call-1", toolName: "read_document" });
    handler.handle({ type: "tool-end", toolCallId: "call-1", toolName: "read_document", isError: false });

    expect(events).toHaveLength(0);
  });
});
