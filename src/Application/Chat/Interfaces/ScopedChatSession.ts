import type { ReasoningEffort } from "../Types/ReasoningEffort";
import type { ChatScope } from "./ChatScope";

export interface ArchivedChatScope
{
  readonly packName: string;
  readonly frameName: string | null;
  readonly archivedAt: string;
}

export interface ScopedChatSession
{
  readonly id: string;
  readonly scope: ChatScope;
  readonly title: string;
  readonly renamed: boolean;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly reasoningEffort: ReasoningEffort | null;
  readonly archivedScope: ArchivedChatScope | null;
  readonly referencesPinned: boolean | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
