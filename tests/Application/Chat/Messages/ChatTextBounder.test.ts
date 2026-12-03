import { describe, expect, it } from "vitest";

import { ChatTextBounder } from "@/Application/Chat/Messages/ChatTextBounder";

describe("ChatTextBounder", () => {
  it("never persists raw SVG dumps, base64 runs or data URLs in text", () => {
    const clamped = ChatTextBounder.clampText(`<svg viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg> data:image/png;base64,${"A".repeat(600)} done`);
    expect(clamped).not.toContain("<svg");
    expect(clamped).not.toContain("data:image");
    expect(clamped).not.toContain("A".repeat(100));
    expect(ChatTextBounder.compactToolSummary(null)).toBeNull();
    expect(ChatTextBounder.compactToolSummary("<svg><path d='M0 0'/></svg>")).toBeNull();
    expect(clamped).not.toContain("[truncated");
  });

  it("keeps unsafe-content markers language-neutral", () => {
    const clamped = ChatTextBounder.clampText(`see data:image/png;base64,${"B".repeat(600)} ${"C".repeat(400)}`, 200);
    expect(clamped).toContain("[image]");
    expect(clamped).toContain("[+");
    expect(clamped).not.toMatch(/chars|omitted|truncated|reference/i);
  });
});
