import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { AGENT_FOLLOW_CONFIG } from "../Config/AgentFollowConfig";
import type { AgentCameraTarget } from "../Interfaces/AgentCameraTarget";

export class AgentFocusFraming
{
  static rects(targets: readonly AgentCameraTarget[], input: {
    readonly frames: readonly Frame[];
    readonly layerBounds: (frameId: string, layerIds: readonly string[]) => FrameRect | null;
  }): readonly FrameRect[] | null
  {
    const rects: FrameRect[] = [];

    for (const target of targets) {
      const frame = input.frames.find((candidate) => candidate.id === target.frameId);

      if (frame === undefined) {
        return null;
      }

      const layers = target.layerIds.length === 0 ? null : input.layerBounds(frame.id, target.layerIds);
      rects.push(layers === null ? frame.rect : AgentFocusFraming.withContext(layers, frame.rect));
    }

    return rects;
  }

  private static withContext(layers: FrameRect, frame: FrameRect): FrameRect
  {
    const margin = 1 + AGENT_FOLLOW_CONFIG.layerMarginShare * 2;
    const width = Math.max(layers.width * margin, frame.width * AGENT_FOLLOW_CONFIG.layerMinFrameShare);
    const height = Math.max(layers.height * margin, frame.height * AGENT_FOLLOW_CONFIG.layerMinFrameShare);
    const centerX = layers.x + layers.width / 2;
    const centerY = layers.y + layers.height / 2;

    return { x: centerX - width / 2, y: centerY - height / 2, width, height };
  }
}
