import { useEffect, useRef } from "react";

import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { AGENT_FOLLOW_CONFIG } from "../../Models/Editor/AgentFollow/Config/AgentFollowConfig";
import type { PackCanvasAgentCueDeps } from "../../Models/Editor/AgentFollow/Interfaces/PackCanvasAgentCueDeps";
import { AgentFocusFraming } from "../../Models/Editor/AgentFollow/Models/AgentFocusFraming";
import type { AgentCameraCue } from "../../Models/Editor/AgentFollow/Types/AgentCameraCue";
import type { AgentRevealCue } from "../../Models/Editor/AgentFollow/Types/AgentRevealCue";

export function usePackCanvasAgentCues(deps: PackCanvasAgentCueDeps): void
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const pendingCameraRef = useRef<{ readonly cue: AgentCameraCue; readonly at: number } | null>(null);
  const arrivalRef = useRef(0);
  const knownRef = useRef(new Map<string, FrameRect>());

  const layerRects = (frameId: string, layerIds: readonly string[]): readonly FrameRect[] => {
    const boxes = depsRef.current.measureLayers(frameId);
    const known = knownRef.current;
    const rects: FrameRect[] = [];

    for (const layerId of layerIds) {
      const key = `${frameId}/${layerId}`;
      const measured = BoundsMeasure.union(boxes.filter((box) => box.id === layerId).map((box) => box.bounds));

      if (measured !== null) {
        known.delete(key);
        known.set(key, measured);
      }

      const rect = measured ?? known.get(key);

      if (rect !== undefined) {
        rects.push(rect);
      }
    }

    while (known.size > AGENT_FOLLOW_CONFIG.maxKnownLayers) {
      const oldest = known.keys().next();

      if (oldest.done === true) {
        break;
      }

      known.delete(oldest.value);
    }

    return rects;
  };

  const playCamera = (): void => {
    const pending = pendingCameraRef.current;

    if (pending === null) {
      return;
    }

    const { orderedFrames, camera, isCameraHeld } = depsRef.current;
    const now = performance.now();
    const rects = AgentFocusFraming.rects(pending.cue.targets, { frames: orderedFrames, layerBounds: (frameId, layerIds) => BoundsMeasure.union(layerRects(frameId, layerIds)) });

    if (rects === null) {
      if (now - pending.at > AGENT_FOLLOW_CONFIG.pendingFrameMs) {
        pendingCameraRef.current = null;
      }

      return;
    }

    pendingCameraRef.current = null;
    const userHasCamera = now - (camera.userMovedAt.current ?? 0) < AGENT_FOLLOW_CONFIG.userPauseMs;

    if (userHasCamera || isCameraHeld()) {
      return;
    }

    arrivalRef.current = camera.follow(rects, pending.cue.animated ? AGENT_FOLLOW_CONFIG.flightMs : 0);
  };

  const playReveal = (cue: AgentRevealCue): void => {
    const { orderedFrames, reveals, requestRender } = depsRef.current;
    const rects = layerRects(cue.frameId, cue.layerIds);

    if (cue.phase === "intent") {
      reveals.capture(cue.toolCallId, rects);

      return;
    }

    const frame = orderedFrames.find((candidate) => candidate.id === cue.frameId);

    if (frame === undefined) {
      return;
    }

    const now = performance.now();
    reveals.request({ frameId: frame.id, toolCallId: cue.toolCallId, frameRect: frame.rect, rects, startAt: Math.max(now, arrivalRef.current) }, now);
    requestRender();
  };

  const playRef = useRef({ playCamera, playReveal });
  playRef.current = { playCamera, playReveal };

  useEffect(() => {
    if (deps.cues === null) {
      return;
    }

    return deps.cues.subscribe((cue) => {
      if (cue.kind === "reveal") {
        playRef.current.playReveal(cue);

        return;
      }

      pendingCameraRef.current = { cue, at: performance.now() };
      playRef.current.playCamera();
    });
  }, [deps.cues]);

  useEffect(() => {
    playRef.current.playCamera();
  }, [deps.orderedFrames]);
}
