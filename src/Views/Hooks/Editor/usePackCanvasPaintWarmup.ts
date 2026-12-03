import { useEffect } from "react";

import type { Frame } from "@/Domain/Project/Interfaces/Frame";

import { FramePaintWarmup } from "../../Models/Editor/Workspace/Canvas/FramePaintWarmup";
import type { CanvasFrameView } from "../../Models/Editor/Workspace/Canvas/Interfaces/CanvasFrameView";

export function usePackCanvasPaintWarmup(input: { readonly frames: readonly Frame[]; readonly frameViews: readonly CanvasFrameView[]; readonly requestRender: () => void }): void
{
  const { frames, frameViews, requestRender } = input;

  useEffect(() => {
    const unbuilt = frameViews
      .map((view, index) => ({ view, weight: frames[index]?.content.artwork.length ?? 0 }))
      .filter((entry) => entry.view.artworkReady === false)
      .sort((a, b) => a.weight - b.weight)
      .map((entry) => entry.view);

    if (unbuilt.length === 0) {
      return undefined;
    }

    return new FramePaintWarmup(unbuilt, requestRender).start();
  }, [frames, frameViews, requestRender]);
}
