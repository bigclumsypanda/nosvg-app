import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { FrameTargetRequest } from "../Interfaces/FrameTargetRequest";
import type { FrameTargetResult } from "../Interfaces/FrameTargetResult";
import { AgentRunScopeModel } from "./AgentRunScope";

export class FrameTargetResolver
{
  static resolve(request: FrameTargetRequest): FrameTargetResult
  {
    const explicit = request.explicitFrameId;

    if (explicit !== undefined && explicit !== null) {
      return FrameTargetResolver.resolveExplicit(request, explicit);
    }

    const fallback = FrameTargetResolver.defaultFrameId(request.scope, request.packFrameIds);

    if (fallback !== null) {
      return { ok: true, frameId: fallback };
    }

    const mentioned = FrameTargetResolver.inPackMentions(request.scope, request.packFrameIds);
    const candidates = mentioned.length > 1 ? mentioned : [...request.packFrameIds];

    return { ok: false, error: `frameId is required: pass one of ${candidates.join(", ")}` };
  }

  static defaultFrameId(scope: AgentRunScope, packFrameIds: ReadonlySet<string>): string | null
  {
    const mentioned = FrameTargetResolver.inPackMentions(scope, packFrameIds);

    if (mentioned.length === 1) {
      return mentioned[0] ?? null;
    }

    if (mentioned.length === 0 && packFrameIds.size === 1) {
      return [...packFrameIds][0] ?? null;
    }

    return null;
  }

  private static resolveExplicit(request: FrameTargetRequest, explicit: string): FrameTargetResult
  {
    if (explicit.trim().length === 0) {
      return { ok: false, error: "frameId must be a non-empty frame id" };
    }

    try {
      AgentRunScopeModel.assertFrameInPack(request.scope, explicit, request.packFrameIds);
    } catch {
      return { ok: false, error: `frame '${explicit}' is not part of the active pack; valid frame ids: ${[...request.packFrameIds].join(", ")}` };
    }

    return { ok: true, frameId: explicit };
  }

  private static inPackMentions(scope: AgentRunScope, packFrameIds: ReadonlySet<string>): readonly string[]
  {
    const seen = new Set<string>();
    const ordered: string[] = [];

    for (const id of scope.mentionedFrameIds) {
      if (!packFrameIds.has(id) || seen.has(id)) {
        continue;
      }

      seen.add(id);
      ordered.push(id);
    }

    return ordered;
  }
}
