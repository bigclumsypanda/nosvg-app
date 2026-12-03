import { describe, expect, it } from "vitest";

import { FRAME_LAYOUT_CONFIG } from "@/Domain/Project/Config/FrameLayoutConfig";
import { FrameLayoutEngine } from "@/Domain/Project/Models/FrameLayoutEngine";
import { FrameOverlapChecker } from "@/Domain/Project/Models/FrameOverlapChecker";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

function id(value: string): FrameId
{
  return value as FrameId;
}

describe("FrameLayoutEngine", () => {
  it("keeps the gap invariant when dragging one frame into a neighbor", () => {
    const gap = FRAME_LAYOUT_CONFIG.gap;

    const result = FrameLayoutEngine.resolve({
      entries: [
        { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
        { id: id("b"), rect: { x: 200, y: 0, width: 100, height: 100 } },
      ],
      frameOrder: [id("a"), id("b")],
      initiatingId: id("a"),
      proposedRect: { x: 150, y: 0, width: 100, height: 100 },
      push: { dx: 150, dy: 0 },
    });

    if (!result.ok) {
      throw new Error(`expected layout to resolve: ${result.reason}`);
    }

    const rects = result.proposal.rects;
    const movedA = rects["a"];
    const movedB = rects["b"];

    if (movedA === undefined || movedB === undefined) {
      throw new Error("expected both rects in the proposal");
    }

    expect(movedA).toEqual({ x: 150, y: 0, width: 100, height: 100 });
    expect(movedB.x).toBe(150 + 100 + gap);

    expect(FrameOverlapChecker.satisfies([
      { id: id("a"), rect: movedA },
      { id: id("b"), rect: movedB },
    ])).toBe(true);
  });

  it("propagates a push chain through three neighbors as one proposal", () => {
    const result = FrameLayoutEngine.resolve({
      entries: [
        { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
        { id: id("b"), rect: { x: 132, y: 0, width: 100, height: 100 } },
        { id: id("c"), rect: { x: 264, y: 0, width: 100, height: 100 } },
        { id: id("d"), rect: { x: 396, y: 0, width: 100, height: 100 } },
      ],
      frameOrder: [id("a"), id("b"), id("c"), id("d")],
      initiatingId: id("a"),
      proposedRect: { x: 60, y: 0, width: 100, height: 100 },
      push: { dx: 60, dy: 0 },
    });

    if (!result.ok) {
      throw new Error(`expected chain to resolve: ${result.reason}`);
    }

    expect(result.proposal.movedIds).toContain(id("b"));
    expect(result.proposal.movedIds).toContain(id("c"));
    expect(result.proposal.movedIds).toContain(id("d"));

    const entries = Object.entries(result.proposal.rects).map(([frameId, rect]) => ({ id: id(frameId), rect }));

    expect(FrameOverlapChecker.satisfies(entries)).toBe(true);
  });

  it("is deterministic for the same input regardless of call order", () => {
    const request = {
      entries: [
        { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
        { id: id("b"), rect: { x: 200, y: 0, width: 100, height: 100 } },
        { id: id("c"), rect: { x: 0, y: 200, width: 100, height: 100 } },
      ],
      frameOrder: [id("a"), id("b"), id("c")],
      initiatingId: id("a"),
      proposedRect: { x: 150, y: 50, width: 100, height: 100 },
      push: { dx: 150, dy: 50 },
    } as const;

    const first = FrameLayoutEngine.resolve({ ...request, entries: [...request.entries] });
    const second = FrameLayoutEngine.resolve({ ...request, entries: [...request.entries] });

    expect(second).toEqual(first);
  });

  it("treats the gap check symmetrically", () => {
    const first = { x: 0, y: 0, width: 100, height: 100 };
    const second = { x: 100 + FRAME_LAYOUT_CONFIG.gap - 1, y: 0, width: 100, height: 100 };

    expect(FrameOverlapChecker.violates(first, second)).toBe(true);
    expect(FrameOverlapChecker.violates(second, first)).toBe(true);

    const separated = { x: 100 + FRAME_LAYOUT_CONFIG.gap, y: 0, width: 100, height: 100 };

    expect(FrameOverlapChecker.violates(first, separated)).toBe(false);
    expect(FrameOverlapChecker.violates(separated, first)).toBe(false);
  });

  it("rejects non-finite and out-of-range input without partial movement", () => {
    const invalid = FrameLayoutEngine.resolve({
      entries: [{ id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } }],
      frameOrder: [id("a")],
      initiatingId: id("a"),
      proposedRect: { x: Number.NaN, y: 0, width: 100, height: 100 },
      push: { dx: 10, dy: 0 },
    });

    expect(invalid.ok).toBe(false);

    const tooSmall = FrameLayoutEngine.resolve({
      entries: [{ id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } }],
      frameOrder: [id("a")],
      initiatingId: id("a"),
      proposedRect: { x: 0, y: 0, width: 1, height: 1 },
      push: { dx: 0, dy: 0 },
    });

    expect(tooSmall.ok).toBe(false);
  });

  it("never mutates the input snapshot while calculating", () => {
    const entries = [
      { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
      { id: id("b"), rect: { x: 200, y: 0, width: 100, height: 100 } },
    ];

    const before = JSON.stringify(entries);

    const result = FrameLayoutEngine.resolve({
      entries,
      frameOrder: [id("a"), id("b")],
      initiatingId: id("a"),
      proposedRect: { x: 150, y: 0, width: 100, height: 100 },
      push: { dx: 150, dy: 0 },
    });

    expect(result.ok).toBe(true);
    expect(JSON.stringify(entries)).toBe(before);
  });
});
