import { describe, expect, it } from "vitest";

import { ChatTitleNamer } from "@/Application/Chat/Messages/ChatTitleNamer";

describe("ChatTitleNamer", () => {
  it("names chats from the first request or sequence, keeping explicit renames", () => {
    expect(ChatTitleNamer.defaultTitle(null, 2)).toBe("Chat 2");
    expect(ChatTitleNamer.defaultTitle("  Make a red door  ", 1)).toBe("Make a red door");
    expect(ChatTitleNamer.defaultTitle("x".repeat(100), 1).length).toBeLessThanOrEqual(48);
    expect(ChatTitleNamer.nextTitle({ title: "Chat 1", renamed: false }, "Paint the roof")).toBe("Paint the roof");
    expect(ChatTitleNamer.nextTitle({ title: "My idea", renamed: true }, "Paint the roof")).toBeNull();
  });
});
