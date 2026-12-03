import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { AgentRunScopeInput } from "../Interfaces/AgentRunScopeInput";

// Guards fail closed: forged, stale or cross-Pack targets are rejected, even if a same-named frame exists elsewhere.
export class AgentRunScopeModel
{
  static capture(input: AgentRunScopeInput): AgentRunScope
  {
    if (input.projectId.trim().length === 0) {
      throw new Error("run scope projectId must be non-empty");
    }

    if (input.packId.trim().length === 0) {
      throw new Error("run scope packId must be non-empty");
    }

    if (input.chatId.trim().length === 0) {
      throw new Error("run scope chatId must be non-empty");
    }

    const mentioned = [...(input.mentionedFrameIds ?? [])];

    if (mentioned.some((id) => id.trim().length === 0)) {
      throw new Error("run scope mentionedFrameIds must be non-empty");
    }

    return {
      projectId: input.projectId,
      packId: input.packId,
      chatId: input.chatId,
      mentionedFrameIds: mentioned,
      projectRevision: input.projectRevision,
    };
  }

  static frameInPack(scope: AgentRunScope, frameId: string, packFrameIds: ReadonlySet<string>): boolean
  {
    if (scope.packId.length === 0 || frameId.length === 0) {
      return false;
    }

    return packFrameIds.has(frameId);
  }

  static assertFrameInPack(scope: AgentRunScope, frameId: string, packFrameIds: ReadonlySet<string>): void
  {
    if (!AgentRunScopeModel.frameInPack(scope, frameId, packFrameIds)) {
      throw new Error(`frame '${frameId}' is not part of the run pack`);
    }
  }
}
