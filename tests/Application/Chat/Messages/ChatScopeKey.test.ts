import { describe, expect, it } from "vitest";

import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";

describe("ChatScopeKey", () => {
  it("keys chats by pack scope", () => {
    const first = ChatScopeKey.forScope({ projectId: "p", packId: "k" }, "chat-1");
    const second = ChatScopeKey.forScope({ projectId: "p", packId: "k" }, "chat-2");

    expect(first).not.toBe(second);
    expect(first).toContain("pack:k");
  });

  it("rejects blank scope ids", () => {
    expect(() => ChatScopeKey.assertValid({ projectId: "", packId: "k" })).toThrow();
    expect(() => ChatScopeKey.assertValid({ projectId: "p", packId: "  " })).toThrow();
  });
});
