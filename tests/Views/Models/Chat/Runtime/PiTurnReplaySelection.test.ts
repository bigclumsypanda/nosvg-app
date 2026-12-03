import { describe, expect, it } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { PiTurnReplaySelection } from "@/Views/Models/Chat/Runtime/PiTurnReplaySelection";

const CREATED = "2026-01-01T00:00:00.000Z";

function turn(index: number, tokens: number): ChatMessage[]
{
  const replay = { messages: [{ role: "user", content: [{ type: "text", text: "x".repeat(tokens * 4 - 60) }] }] };

  const reply: ChatAssistantMessage = {
    id: `a${index}`,
    role: "assistant",
    text: "",
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "p",
    chatId: "c",
    profileId: null,
    modelId: null,
    tools: [],
    error: null,
    committedOperationIds: [],
    replay,
    createdAt: CREATED,
    updatedAt: CREATED,
  };

  return [{ id: `u${index}`, role: "user", text: "go", attachments: [], createdAt: CREATED }, reply];
}

function thread(count: number, tokens = 10_000): ChatMessage[]
{
  return Array.from({ length: count }, (_, index) => turn(index, tokens)).flat();
}

describe("PiTurnReplaySelection", () => {
  it("keeps every turn whole within the budget, then lets the oldest go in steps so the prefix stays put between them", () => {
    expect([...PiTurnReplaySelection.select(thread(4), 50_000)]).toEqual(["a0", "a1", "a2", "a3"]);

    const six = [...PiTurnReplaySelection.select(thread(6), 50_000)];
    const seven = [...PiTurnReplaySelection.select(thread(7), 50_000)];

    expect(six).toEqual(["a3", "a4", "a5"]);
    expect(seven[0]).toBe("a3");
    expect(seven).toEqual(["a3", "a4", "a5", "a6"]);
  });

  it("never replays a reply without the user message it answered", () => {
    const [, reply] = turn(0, 1_000);

    expect(PiTurnReplaySelection.select(reply === undefined ? [] : [reply], 50_000).size).toBe(0);
  });
});
