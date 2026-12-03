import type { AgentEvent } from "@earendil-works/pi-agent-core";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import { PiAgentEventMapper } from "@/Application/Agents/Pi/Models/PiAgentEventMapper";
import { PiRunTracker } from "@/Application/Agents/Pi/Models/PiRunTracker";

function toolCallUpdate(): AgentEvent
{
  const partial = fauxAssistantMessage(fauxToolCall("read_document", { layerId: "x" }, { id: "call-1" }), { stopReason: "toolUse" });

  return {
    type: "message_update",
    message: partial,
    assistantMessageEvent: { type: "toolcall_delta", contentIndex: 0, delta: "{}", partial },
  };
}

describe("PiAgentEventMapper streaming tool calls", () => {
  it("maps a streamed tool call to a tool-call-delta before execution", () => {
    const tracker = new PiRunTracker(8);

    const events = PiAgentEventMapper.map(toolCallUpdate(), tracker);

    expect(events).toEqual([{
      type: "tool-call-delta",
      toolCallId: "call-1",
      toolName: "read_document",
      input: '{"layerId":"x"}',
    }]);
  });

  it("ignores a tool call whose content block is missing", () => {
    const partial = fauxAssistantMessage("hello");

    const event = {
      type: "message_update",
      message: partial,
      assistantMessageEvent: { type: "toolcall_delta", contentIndex: 3, delta: "{}", partial },
    } as AgentEvent;

    expect(PiAgentEventMapper.map(event, new PiRunTracker(8))).toEqual([]);
  });
});
