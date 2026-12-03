import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { ScopedAgentRunContext } from "../Interfaces/ScopedAgentRunContext";

export class LiveRunScope
{
  static scope(captured: AgentRunScope, live: () => ScopedAgentRunContext | null): AgentRunScope
  {
    const packId = (): string => LiveRunScope.same(captured.projectId, live())?.packId ?? captured.packId;

    return {
      projectId: captured.projectId,
      chatId: captured.chatId,
      projectRevision: captured.projectRevision,
      get packId(): string
      {
        return packId();
      },
      get mentionedFrameIds(): readonly string[]
      {
        return packId() === captured.packId ? captured.mentionedFrameIds : [];
      },
    };
  }

  static context(captured: ScopedAgentRunContext, live: () => ScopedAgentRunContext | null): ScopedAgentRunContext
  {
    const current = (): ScopedAgentRunContext => LiveRunScope.same(captured.projectId, live()) ?? captured;

    return {
      projectId: captured.projectId,
      engineFor: captured.engineFor,
      coordinator: captured.coordinator,
      get packId(): string
      {
        return current().packId;
      },
      get packName(): string
      {
        return current().packName;
      },
      get projectRevision(): number
      {
        return current().projectRevision;
      },
      get frames(): ScopedAgentRunContext["frames"]
      {
        return current().frames;
      },
    };
  }

  private static same(projectId: string, context: ScopedAgentRunContext | null): ScopedAgentRunContext | null
  {
    return context !== null && context.projectId === projectId ? context : null;
  }
}
