import type { ArtworkImageCache } from "./ArtworkImageCache";
import { ArtworkRevealTimeline } from "./ArtworkRevealTimeline";
import type { ArtworkRevealPaint } from "./Interfaces/ArtworkRevealPaint";
import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";

export class ArtworkRevealScene
{
  static build(input: {
    readonly timeline: ArtworkRevealTimeline;
    readonly frameViews: readonly CanvasFrameView[];
    readonly images: ArtworkImageCache;
    readonly onImageReady: () => void;
    readonly now: number;
  }): ReadonlyMap<string, readonly ArtworkRevealPaint[]>
  {
    const { timeline, images, onImageReady, now } = input;
    const paints = new Map<string, readonly ArtworkRevealPaint[]>();

    for (const view of input.frameViews) {
      if (view.artworkReady !== false || timeline.observes(view.id)) {
        timeline.observe(view.id, view.artwork, now);
      }
    }

    for (const view of input.frameViews) {
      const frame: ArtworkRevealPaint[] = [];

      for (const transition of timeline.transitionsFor(view.id, now)) {
        const from = images.get(transition.from, onImageReady);
        const to = images.get(transition.to, onImageReady);

        if (from === null) {
          continue;
        }

        if (to === null) {
          timeline.hold(transition, now);
        }

        const progress = to === null ? 0 : ArtworkRevealTimeline.progress(transition, now);
        frame.push({ from, to: to ?? from, region: transition.region, progress, direction: transition.direction });
      }

      if (frame.length > 0) {
        paints.set(view.id, frame);
      }
    }

    return paints;
  }
}
