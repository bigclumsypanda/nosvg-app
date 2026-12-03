import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { SystemMessage } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PiHistoryMapper } from "@/Application/Agents/Pi/Models/PiHistoryMapper";
import { PiTurnReplay } from "@/Application/Agents/Pi/Models/PiTurnReplay";
import type { PiModel } from "@/Application/Agents/Pi/Types/PiModel";

const USAGE = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };

function reply(stopReason: "stop" | "toolUse" | "aborted", content: unknown[]): AgentMessage
{
  return { role: "assistant", content, api: "anthropic-messages", provider: "test", model: "m", usage: USAGE, stopReason, timestamp: 2 } as unknown as AgentMessage;
}

const UPDATE: SystemMessage = { role: "system", content: "", sections: { skills: "# Skills\n- compose" }, timestamp: 0 };
const PROMPT = { role: "user", content: [{ type: "text", text: "Listen" }], timestamp: 1 } as AgentMessage;
const CALL = reply("toolUse", [{ type: "thinking", thinking: "", thinkingSignature: "s1" }, { type: "toolCall", id: "c1", name: "listen", arguments: {} }]);

const RESULT = {
  role: "toolResult",
  toolCallId: "c1",
  toolName: "listen",
  content: [{ type: "text", text: "heard" }, { type: "image", data: "AAAA", mimeType: "image/png" }],
  isError: false,
  timestamp: 3,
} as AgentMessage;

const DONE = reply("stop", [{ type: "thinking", thinking: "", thinkingSignature: "s2" }, { type: "text", text: "Heard." }]);

describe("PiTurnReplay", () => {
  it("keeps a turn byte for byte as the model saw it — its system update, reasoning and pictures — and plays it back as those messages", () => {
    const replay = PiTurnReplay.of([UPDATE, PROMPT, CALL, RESULT, DONE], { leading: null, droppedTurns: 2 });

    expect(replay).toEqual({ messages: JSON.parse(JSON.stringify([UPDATE, PROMPT, CALL, RESULT, DONE])) as unknown, droppedTurns: 2 });

    const messages = PiHistoryMapper.toMessages([{ role: "user", text: "Earlier" }, { role: "turn", replay: replay ?? { messages: [] } }], {} as PiModel, () => 0);

    expect(messages.map((message) => message.role)).toEqual(["user", "system", "user", "assistant", "toolResult", "assistant"]);
    expect(messages.slice(1)).toEqual(replay?.messages);
  });

  it("keeps the conversation's opening message with the turn that sent it first", () => {
    const leading: SystemMessage = { role: "system", content: "", sections: { instructions: "Be brief" }, timestamp: 0 };

    expect(PiTurnReplay.of([PROMPT, DONE], { leading, droppedTurns: 0 })?.leading).toEqual(leading);
  });

  it("keeps no turn that was stopped or ended on an open tool call", () => {
    expect(PiTurnReplay.of([PROMPT, CALL], { leading: null, droppedTurns: 0 })).toBeNull();
    expect(PiTurnReplay.of([PROMPT, CALL, RESULT, reply("aborted", [])], { leading: null, droppedTurns: 0 })).toBeNull();
  });
});
