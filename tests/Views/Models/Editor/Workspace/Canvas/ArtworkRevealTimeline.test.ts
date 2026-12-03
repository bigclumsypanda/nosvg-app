import { describe, expect, it } from "vitest";

import { ArtworkRevealTimeline } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkRevealTimeline";
import { ARTWORK_REVEAL_CONFIG } from "@/Views/Models/Editor/Workspace/Canvas/Config/ArtworkRevealConfig";

const FRAME = { x: 0, y: 0, width: 800, height: 600 };

function request(overrides: { readonly rects?: readonly { x: number; y: number; width: number; height: number }[]; readonly startAt?: number } = {})
{
  return { frameId: "frame-a", toolCallId: "call-1", frameRect: FRAME, rects: overrides.rects ?? [], startAt: overrides.startAt ?? 100 };
}

describe("ArtworkRevealTimeline", () => {
  it.each(["cue first", "artwork first"] as const)("reveals the old artwork turning into the new one when the %s", (order) => {
    const timeline = new ArtworkRevealTimeline();
    timeline.observe("frame-a", "<old/>", 0);

    if (order === "cue first") {
      timeline.request(request(), 100);
      timeline.observe("frame-a", "<new/>", 120);
    } else {
      timeline.observe("frame-a", "<new/>", 90);
      timeline.request(request(), 100);
    }

    expect(timeline.transitionsFor("frame-a", 150)).toMatchObject([{ from: "<old/>", to: "<new/>" }]);
    expect(timeline.transitionsFor("frame-a", 100 + ARTWORK_REVEAL_CONFIG.durationMs + 1)).toEqual([]);
    expect(timeline.isAnimating()).toBe(false);
  });

  it("covers where the layers were before the change and where they are after it", () => {
    const timeline = new ArtworkRevealTimeline();
    timeline.observe("frame-a", "<old/>", 0);
    timeline.capture("call-1", [{ x: 100, y: 100, width: 100, height: 100 }]);
    timeline.request(request({ rects: [{ x: 300, y: 100, width: 100, height: 100 }] }), 100);
    timeline.observe("frame-a", "<new/>", 110);

    const [transition] = timeline.transitionsFor("frame-a", 150);

    expect(transition?.region.x).toBeLessThan(100);
    expect((transition?.region.x ?? 0) + (transition?.region.width ?? 0)).toBeGreaterThan(400);
  });

  it.each(
    [
      ["a new layer rises from the bottom", [], [{ x: 100, y: 100, width: 200, height: 50 }], "bottom-to-top"],
      ["a wide changed layer fades left to right", [{ x: 100, y: 100, width: 200, height: 50 }], [{ x: 100, y: 100, width: 220, height: 50 }], "left-to-right"],
      ["a tall changed layer fades top to bottom", [{ x: 100, y: 100, width: 50, height: 200 }], [{ x: 100, y: 100, width: 50, height: 200 }], "top-to-bottom"],
      ["a frame-wide change fades top to bottom", [], [], "top-to-bottom"],
    ] as const,
  )("%s", (_case, before, after, direction) => {
    const timeline = new ArtworkRevealTimeline();
    timeline.observe("frame-a", "<old/>", 0);
    timeline.capture("call-1", before);
    timeline.request(request({ rects: after }), 100);
    timeline.observe("frame-a", "<new/>", 110);

    expect(timeline.transitionsFor("frame-a", 150)[0]?.direction).toBe(direction);
  });

  it("does not animate an unrelated change that happened long before the cue", () => {
    const timeline = new ArtworkRevealTimeline();
    timeline.observe("frame-a", "<old/>", 0);
    timeline.observe("frame-a", "<user-edit/>", 10);
    timeline.request(request(), 10 + ARTWORK_REVEAL_CONFIG.recentChangeMs + 500);

    expect(timeline.transitionsFor("frame-a", 2_000)).toEqual([]);
  });
});
