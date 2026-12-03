import { describe, expect, it } from "vitest";

import { FrameSnapEngine } from "@/Views/Models/Editor/Workspace/Canvas/FrameSnapEngine";

const BOX = { x: 0, y: 0, width: 100, height: 100 };

describe("FrameSnapEngine", () => {
  it("snaps the dragged left edge to a neighbor right edge with a guide", () => {
    const result = FrameSnapEngine.snapMove({ x: 103, y: 0, width: 100, height: 100 }, [{ rect: BOX }], 1);
    const guide = result.guides.find((candidate) => candidate.kind === "align" && candidate.axis === "x");

    expect(result.rect.x).toBe(100);
    expect(result.dx).toBe(-3);
    expect(guide).toMatchObject({ kind: "align", axis: "x", position: 100 });
  });

  it("leaves distant frames untouched without guides", () => {
    const proposed = { x: 500, y: 500, width: 100, height: 100 };
    const result = FrameSnapEngine.snapMove(proposed, [{ rect: BOX }], 1);

    expect(result.rect).toEqual(proposed);
    expect(result.guides).toEqual([]);
  });

  it("scales the snap threshold with zoom", () => {
    const proposed = { x: 110, y: 300, width: 50, height: 50 };

    expect(FrameSnapEngine.snapMove(proposed, [{ rect: BOX }], 1).rect.x).toBe(110);
    expect(FrameSnapEngine.snapMove(proposed, [{ rect: BOX }], 0.5).rect.x).toBe(100);
  });

  it("snaps to the gap already used between row neighbors and reports both gaps", () => {
    const others = [{ rect: BOX }, { rect: { x: 140, y: 0, width: 100, height: 100 } }];
    const result = FrameSnapEngine.snapMove({ x: 283, y: 10, width: 50, height: 50 }, others, 1);
    const gaps = result.guides.filter((guide) => guide.kind === "gap");

    expect(result.rect.x).toBe(280);
    expect(gaps).toHaveLength(2);
    expect(gaps.every((guide) => guide.kind === "gap" && guide.distance === 40)).toBe(true);
  });

  it("centers a box between two neighbors with equal gaps", () => {
    const others = [{ rect: BOX }, { rect: { x: 300, y: 0, width: 100, height: 100 } }];
    const result = FrameSnapEngine.snapMove({ x: 152, y: 20, width: 100, height: 40 }, others, 1);

    expect(result.rect.x).toBe(150);
    expect(result.guides.filter((guide) => guide.kind === "gap").map((guide) => guide.kind === "gap" ? guide.distance : 0)).toEqual([50, 50]);
  });

  it("snaps the resize edge to a neighbor edge", () => {
    const result = FrameSnapEngine.snapResize({ x: 103, y: 0, width: 100, height: 100 }, { edge: "left", minSize: 8 }, [{ rect: BOX }], 1);

    expect(result.rect.x).toBe(100);
    expect(result.rect.width).toBe(103);
    expect(result.guides.length).toBeGreaterThan(0);
  });
});
