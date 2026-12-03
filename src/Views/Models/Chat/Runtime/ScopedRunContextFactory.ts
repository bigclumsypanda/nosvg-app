import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { ScopedAgentRunFrame } from "@/Application/Agents/Interfaces/ScopedAgentRunFrame";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { ScopedRunContextInput } from "./Interfaces/ScopedRunContextInput";

export class ScopedRunContextFactory
{
  static create(input: ScopedRunContextInput): ScopedAgentRunContext | null
  {
    const pack = input.project.packs.find((candidate) => candidate.id === input.packId);

    if (pack === undefined) {
      return null;
    }

    const coordinator = input.coordinator();
    const frames: ScopedAgentRunFrame[] = [];

    for (const frame of input.project.frames) {
      if (frame.packId !== pack.id) {
        continue;
      }

      const layers = Object.values(frame.content.manifest.layers);

      frames.push({
        id: frame.id,
        packId: frame.packId,
        name: frame.name,
        width: frame.rect.width,
        height: frame.rect.height,
        layerCount: layers.length,
        topLayerNames: layers.slice(0, 8).map((layer) => layer.name),
      });
    }

    return {
      projectId: input.project.id,
      packId: pack.id,
      packName: pack.name,
      projectRevision: coordinator?.revision ?? 0,
      frames,
      engineFor: (frameId) => {
        try {
          return input.coordinator()?.adapterFor(frameId as FrameId)?.engine ?? null;
        } catch {
          return null;
        }
      },
      coordinator: input.coordinator,
    };
  }
}
