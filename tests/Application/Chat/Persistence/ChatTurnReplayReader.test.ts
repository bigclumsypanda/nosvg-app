import { describe, expect, it } from "vitest";

import { ChatTurnReplayReader } from "@/Application/Chat/Persistence/ChatTurnReplayReader";

describe("ChatTurnReplayReader", () => {
  it("reads a saved turn back — its system update, opening message and dropped-turn count — and takes anything else for no replay", () => {
    const update = { role: "system", content: "", sections: { skills: "# Skills" } };
    const leading = { role: "system", content: "", sections: { "nodaw-instructions": "Be brief" }, toolsAdded: [] };
    const replay = { messages: [update, { role: "user", content: [{ type: "text", text: "hi" }] }, { role: "assistant", content: [], stopReason: "stop" }], leading, droppedTurns: 1 };

    expect(ChatTurnReplayReader.read(JSON.parse(JSON.stringify(replay)))).toEqual(replay);
    expect(ChatTurnReplayReader.read(undefined)).toBeNull();
    expect(ChatTurnReplayReader.read({ messages: [] })).toBeNull();
    expect(ChatTurnReplayReader.read({ messages: [{ role: "tool", content: [] }] })).toBeNull();
    expect(ChatTurnReplayReader.read({ messages: [{ role: "user", content: "text" }] })).toBeNull();
    expect(ChatTurnReplayReader.read({ ...replay, leading: { role: "user", content: [] } })).toBeNull();
  });
});
