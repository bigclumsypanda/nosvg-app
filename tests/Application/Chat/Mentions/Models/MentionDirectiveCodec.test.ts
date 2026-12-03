import { describe, expect, it } from "vitest";

import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";

describe("MentionDirectiveCodec", () => {
  it("round-trips one and multiple frame directives", () => {
    const first = MentionDirectiveCodec.serialize({ type: "frame", label: "Hero", id: "frame-a" });
    const second = MentionDirectiveCodec.serialize({ type: "frame", label: "Side", id: "frame-b" });
    const text = `compare ${first} and ${second} please`;
    const parsed = MentionDirectiveCodec.parseMany(text);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ type: "frame", label: "Hero", id: "frame-a" });
    expect(parsed[1]).toMatchObject({ type: "frame", label: "Side", id: "frame-b" });
    expect(first).toBe(":frame[Hero]{name=frame-a}");
  });

  it("never parses identity from the display name", () => {
    const parsed = MentionDirectiveCodec.parseMany("fix :frame[Old name]{frameId=frame-a}");

    expect(parsed[0]?.id).toBe("frame-a");
    expect(parsed[0]?.label).toBe("Old name");
  });

  it("keeps reading legacy type-specific payload names", () => {
    expect(MentionDirectiveCodec.parseMany(":layer[Hero / Door]{layerId=frame-a::door}")[0]?.id).toBe("frame-a::door");
  });

  it("renders a human-readable fallback without id payloads", () => {
    const serialized = MentionDirectiveCodec.serialize({ type: "frame", label: "Hero", id: "frame-a" });

    expect(MentionDirectiveCodec.toPlainText(`look at ${serialized} please`)).toBe("look at @Hero please");
  });
});
