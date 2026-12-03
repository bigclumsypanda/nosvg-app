import { describe, expect, it } from "vitest";

import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import { MCP_SERVER_ACTIVITY_LIMIT } from "@/Application/McpServer/Config/McpServerConfig";
import { McpServerActivityLog } from "@/Views/Models/Chat/McpServer/McpServerActivityLog";

const BASE = { agentId: "nosvg-mcp", mode: "svg-editor" as const, contextKey: "ctx", turnId: "turn" };

function requested(toolCallId: string): NoSvgAgentEvent
{
  return { ...BASE, type: "tool-requested", stepNumber: 1, toolName: "get_layer", toolCallId };
}

describe("McpServerActivityLog", () => {
  it("folds one call's lifecycle into a single card", () => {
    const log = new McpServerActivityLog(() => 1000);
    const call = { callId: "call-1", clientName: "claude-code" };

    log.record(requested("call-1"), call);
    log.record({ ...BASE, type: "tool-execution-started", stepNumber: 1, toolName: "get_layer", toolCallId: "call-1" }, call);
    log.record({ ...BASE, type: "tool-result", stepNumber: 1, toolName: "get_layer", toolCallId: "call-1", category: "read", durationMs: 3, summary: "door" }, call);

    const [entry] = log.snapshot();

    expect(log.snapshot()).toHaveLength(1);
    expect(entry).toMatchObject({ callId: "call-1", clientName: "claude-code", receivedAt: 1000 });
    expect(entry?.activity).toMatchObject({ status: "succeeded", summary: "door", durationMs: 3 });
  });

  it("keeps only the newest calls and can be cleared", () => {
    const log = new McpServerActivityLog();
    let notified = 0;

    log.subscribe(() => {
      notified += 1;
    });

    for (let index = 0; index < MCP_SERVER_ACTIVITY_LIMIT + 5; index += 1) {
      log.record(requested(`call-${index}`), { callId: `call-${index}`, clientName: null });
    }

    expect(log.snapshot()).toHaveLength(MCP_SERVER_ACTIVITY_LIMIT);
    expect(log.snapshot()[0]?.callId).toBe("call-5");

    log.clear();
    expect(log.snapshot()).toEqual([]);
    expect(notified).toBe(MCP_SERVER_ACTIVITY_LIMIT + 6);
  });
});
