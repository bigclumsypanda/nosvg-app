import type { Frame } from "@/Domain/Project/Interfaces/Frame";

import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";
import type { LiveFramePreview } from "./Interfaces/LiveFramePreview";

export class LiveFramePreviewOverlay
{
  static apply(views: readonly CanvasFrameView[], frames: readonly Frame[], preview: LiveFramePreview | null): readonly CanvasFrameView[]
  {
    if (preview === null) {
      return views;
    }

    const current = frames.find((frame) => frame.id === preview.frameId)?.content === preview.content;

    if (!current) {
      return views;
    }

    return views.map((view) => view.id === preview.frameId ? { ...view, artwork: preview.markup, artworkReady: true } : view);
  }
}
