import { describe, expect, it } from "vitest";

import { FRAME_LAYOUT_CONFIG } from "@/Domain/Project/Config/FrameLayoutConfig";
import { FrameOverlapChecker } from "@/Domain/Project/Models/FrameOverlapChecker";
import { FramePlacementPolicy } from "@/Domain/Project/Models/FramePlacementPolicy";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

function id(value: string): FrameId
{
  return value as FrameId;
}

describe("FramePlacementPolicy", () => {
  it("places the next frame to the right of the active frame", () => {
    const gap = FRAME_LAYOUT_CONFIG.gap;

    const placement = FramePlacementPolicy.place({
      entries: [{ id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } }],
      frameOrder: [id("a")],
      activeFrameId: id("a"),
      width: 100,
      height: 100,
      newFrameId: id("b"),
    });

    if (placement === null) {
      throw new Error("expected placement");
    }

    expect(placement.rect).toEqual({ x: 0 + 100 + gap, y: 0, width: 100, height: 100 });
    expect(placement.pushedCount).toBe(0);
  });

  it("finds a deterministic free lane when the preferred spot is occupied", () => {
    const gap = FRAME_LAYOUT_CONFIG.gap;

    const placement = FramePlacementPolicy.place({
      entries: [
        { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
        { id: id("blocker"), rect: { x: 0 + 100 + gap, y: 0, width: 100, height: 100 } },
      ],
      frameOrder: [id("a"), id("blocker")],
      activeFrameId: id("a"),
      width: 100,
      height: 100,
      newFrameId: id("b"),
    });

    if (placement === null) {
      throw new Error("expected placement");
    }

    const all = [
      { id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } },
      { id: id("blocker"), rect: { x: 0 + 100 + gap, y: 0, width: 100, height: 100 } },
      { id: id("b"), rect: placement.rect },
    ];

    expect(FrameOverlapChecker.satisfies(all)).toBe(true);
  });

  it("honors an explicit desired point through the same invariant", () => {
    const placement = FramePlacementPolicy.place({
      entries: [{ id: id("a"), rect: { x: 0, y: 0, width: 100, height: 100 } }],
      frameOrder: [id("a")],
      width: 100,
      height: 100,
      desiredPoint: { x: 500, y: 400 },
      newFrameId: id("b"),
    });

    if (placement === null) {
      throw new Error("expected placement");
    }

    expect(placement.rect.x).toBe(500);
    expect(placement.rect.y).toBe(400);
  });

  it("rejects invalid sizes without placement", () => {
    const placement = FramePlacementPolicy.place({
      entries: [],
      frameOrder: [],
      width: 1,
      height: 1,
      newFrameId: id("b"),
    });

    expect(placement).toBeNull();
  });
});
