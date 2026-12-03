import { describe, expect, it } from "vitest";

import { FrameMentionProvider } from "@/Application/Chat/Mentions/Models/FrameMentionProvider";

const FRAMES = [
  { id: "frame-a", packId: "pack-1", name: "Hero", width: 800, height: 600 },
  { id: "frame-b", packId: "pack-1", name: "Hero", width: 400, height: 300 },
  { id: "frame-x", packId: "pack-2", name: "Hero", width: 800, height: 600 },
];

const CONTEXT = { projectId: "project-1", packId: "pack-1" };

describe("FrameMentionProvider", () => {
  it("lists only frames of the active pack", () => {
    const items = new FrameMentionProvider(FRAMES).list(CONTEXT);

    expect(items.map((item) => item.id).sort()).toEqual(["frame-a", "frame-b"]);
    expect(items.every((item) => item.type === "frame")).toBe(true);
  });

  it("resolves a stable id to the current label", () => {
    const resolution = new FrameMentionProvider(FRAMES).resolve("frame-a", CONTEXT);

    expect(resolution).toMatchObject({ item: { id: "frame-a", label: "Hero" }, inScope: true });
  });

  it("marks forged cross-pack directives out of scope", () => {
    const resolution = new FrameMentionProvider(FRAMES).resolve("frame-x", CONTEXT);

    expect(resolution?.inScope).toBe(false);
  });

  it("returns null for unknown ids", () => {
    expect(new FrameMentionProvider(FRAMES).resolve("missing", CONTEXT)).toBeNull();
  });
});
