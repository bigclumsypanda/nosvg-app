import { describe, expect, it } from "vitest";

import { MentionFormatter } from "@/Views/Models/Chat/Mentions/MentionFormatter";

describe("MentionFormatter", () => {
  it("serializes every entity type to the assistant-ui stable-id shape", () => {
    const formatter = new MentionFormatter();

    expect(formatter.serialize({ id: "frame-a", type: "frame", label: "Hero" })).toBe(":frame[Hero]{name=frame-a}");
    expect(formatter.serialize({ id: "frame-a::door", type: "layer", label: "Hero / Door" })).toBe(":layer[Hero / Door]{name=frame-a::door}");
  });

  it("parses mixed directives back into mention segments", () => {
    const formatter = new MentionFormatter();
    const segments = formatter.parse("a :frame[Hero]{name=frame-a} and :reference[Style]{name=ref-1}");

    expect(segments).toEqual([
      { kind: "text", text: "a " },
      { kind: "mention", type: "frame", label: "Hero", id: "frame-a" },
      { kind: "text", text: " and " },
      { kind: "mention", type: "reference", label: "Style", id: "ref-1" },
    ]);
  });
});
