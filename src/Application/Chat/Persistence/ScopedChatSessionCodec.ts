import type { ChatSessionRecord } from "@/Application/Persistence/Interfaces/ChatSessionRecord";
import type { ArchivedChatScope, ScopedChatSession } from "../Interfaces/ScopedChatSession";
import { ReasoningEffortCodec } from "./ReasoningEffortCodec";

export class ScopedChatSessionCodec
{
  static decode(record: ChatSessionRecord): ScopedChatSession | null
  {
    const meta = ScopedChatSessionCodec.metadata(record.title);

    if (record.projectId === null || record.packId === null) {
      return null;
    }

    return {
      id: record.id,
      scope: {
        projectId: record.projectId,
        packId: record.packId,
      },
      title: meta.title,
      renamed: meta.renamed,
      profileId: meta.profileId,
      modelId: meta.modelId,
      reasoningEffort: ReasoningEffortCodec.from(meta.reasoningEffort),
      referencesPinned: meta.referencesPinned,
      archivedScope: ScopedChatSessionCodec.archived(record.archivedScope),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  static encodeMetadata(session: ScopedChatSession): string
  {
    return JSON.stringify({
      title: session.title,
      renamed: session.renamed,
      profileId: session.profileId,
      modelId: session.modelId,
      reasoningEffort: session.reasoningEffort,
      referencesPinned: session.referencesPinned,
    });
  }

  static encodeArchived(archived: ArchivedChatScope): string
  {
    return JSON.stringify({
      packName: archived.packName,
      frameName: archived.frameName,
      archivedAt: archived.archivedAt,
    });
  }

  private static metadata(title: string): {
    readonly title: string;
    readonly renamed: boolean;
    readonly profileId: string | null;
    readonly modelId: string | null;
    readonly reasoningEffort: unknown;
    readonly referencesPinned: boolean | null;
  }
  {
    try {
      const meta = JSON.parse(title) as {
        title?: unknown;
        renamed?: unknown;
        profileId?: unknown;
        modelId?: unknown;
        reasoningEffort?: unknown;
        referencesPinned?: unknown;
      };

      if (typeof meta.title === "string") {
        return {
          title: meta.title,
          renamed: meta.renamed === true,
          profileId: typeof meta.profileId === "string" ? meta.profileId : null,
          modelId: typeof meta.modelId === "string" ? meta.modelId : null,
          reasoningEffort: meta.reasoningEffort,
          referencesPinned: typeof meta.referencesPinned === "boolean" ? meta.referencesPinned : null,
        };
      }
    } catch {
    }

    return { title, renamed: false, profileId: null, modelId: null, reasoningEffort: null, referencesPinned: null };
  }

  private static archived(raw: string | null | undefined): ArchivedChatScope | null
  {
    if (raw === null || raw === undefined) {
      return null;
    }

    try {
      const meta = JSON.parse(raw) as { packName?: unknown; frameName?: unknown; archivedAt?: unknown };

      if (typeof meta.packName !== "string" || typeof meta.archivedAt !== "string") {
        return null;
      }

      return {
        packName: meta.packName,
        frameName: typeof meta.frameName === "string" ? meta.frameName : null,
        archivedAt: meta.archivedAt,
      };
    } catch {
      return null;
    }
  }
}
