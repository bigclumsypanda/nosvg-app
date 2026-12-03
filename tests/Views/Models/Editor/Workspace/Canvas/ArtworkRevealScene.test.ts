import { describe, expect, it } from "vitest";

import type { ArtworkImageCache } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkImageCache";
import { ArtworkRevealScene } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkRevealScene";
import { ArtworkRevealTimeline } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkRevealTimeline";
import type { CanvasFrameView } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/CanvasFrameView";

const IMAGES = { get: () => null } as unknown as ArtworkImageCache;

function view(input: { readonly id: string; readonly artworkReady?: boolean }): CanvasFrameView
{
  return {
    id: input.id,
    name: "Frame",
    rect: { x: 0, y: 0, width: 8, height: 8 },
    background: { mode: "transparent" },
    artwork: "<svg/>",
    active: false,
    ...(input.artworkReady === undefined ? {} : { artworkReady: input.artworkReady }),
  };
}

describe("ArtworkRevealScene", () => {
  it("tracks the changes of frames whose artwork is built, and of frames already tracked, but does not build the rest", () => {
    const timeline = new ArtworkRevealTimeline();
    timeline.observe("tracked", "<svg/>", 0);

    const frameViews = [view({ id: "built" }), view({ id: "tracked", artworkReady: false }), view({ id: "unbuilt", artworkReady: false })];
    ArtworkRevealScene.build({ timeline, frameViews, images: IMAGES, onImageReady: () => undefined, now: 1 });

    expect(timeline.observes("built")).toBe(true);
    expect(timeline.observes("tracked")).toBe(true);
    expect(timeline.observes("unbuilt")).toBe(false);
  });
});
