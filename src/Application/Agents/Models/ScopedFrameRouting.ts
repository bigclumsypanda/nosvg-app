import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { ImageSourcePlacerDependencies } from "../Interfaces/ImageSourcePlacerDependencies";
import type { ScopedAgentRunContext } from "../Interfaces/ScopedAgentRunContext";
import { FrameTargetResolver } from "./FrameTargetResolver";

export class ScopedFrameRouting
{
  static frames(context: ScopedAgentRunContext, scope: AgentRunScope): Pick<ImageSourcePlacerDependencies, "frame" | "noteFrameCommit">
  {
    return {
      frame: (explicitFrameId) => {
        const target = FrameTargetResolver.resolve({
          scope,
          packFrameIds: ScopedFrameRouting.packFrameIds(context, scope),
          ...(explicitFrameId === undefined ? {} : { explicitFrameId }),
        });

        if (!target.ok) {
          return target;
        }

        const engine = context.engineFor(target.frameId);

        return engine === null ? { ok: false, error: `frame '${target.frameId}' is not part of the active pack` } : { ok: true, frameId: target.frameId, engine };
      },
      noteFrameCommit: (frameId, summary) => {
        context.coordinator()?.noteFrameCommit(frameId as FrameId, summary);
      },
    };
  }

  static packFrameIds(context: ScopedAgentRunContext, scope: AgentRunScope): ReadonlySet<string>
  {
    const live = context.coordinator()?.state.frames
      .filter((frame) => frame.packId === scope.packId)
      .map((frame) => frame.id);

    return new Set(live ?? context.frames.map((frame) => frame.id));
  }
}
