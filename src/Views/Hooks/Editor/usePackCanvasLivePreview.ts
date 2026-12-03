import { type RefObject, useEffect, useRef } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import { TrustedArtwork } from "../../Models/Editor/Preview/TrustedArtwork";
import type { LiveFramePreview } from "../../Models/Editor/Workspace/Canvas/Interfaces/LiveFramePreview";

export function usePackCanvasLivePreview(deps: {
  readonly projectFiles: OpenProjectFileService;
  readonly liveFrameId: FrameId | null;
  readonly requestRender: () => void;
}): RefObject<LiveFramePreview | null>
{
  const { projectFiles, liveFrameId, requestRender } = deps;
  const previewRef = useRef<LiveFramePreview | null>(null);

  useEffect(() => {
    const coordinator = projectFiles.coordinator();

    if (coordinator === null || liveFrameId === null) {
      return;
    }

    let engine: TransactionEngine;

    try {
      engine = coordinator.adapterFor(liveFrameId).engine;
    } catch {
      return;
    }

    const unsubscribe = engine.subscribe((event) => {
      if (event.type !== "gesture_updated") {
        return;
      }

      const frame = coordinator.state.frames.find((candidate) => candidate.id === liveFrameId);

      if (!engine.hasPreviewOverlay || frame === undefined) {
        previewRef.current = null;
        requestRender();

        return;
      }

      const painted = DrawOrderRendering.markup(engine.previewArtwork, engine.manifest, coordinator.state.sortingLayers);

      previewRef.current = { frameId: liveFrameId, content: frame.content, markup: TrustedArtwork.sanitize(painted).markup };
      requestRender();
    });

    return () => {
      unsubscribe();
      previewRef.current = null;
    };
  }, [liveFrameId, projectFiles, requestRender]);

  return previewRef;
}
