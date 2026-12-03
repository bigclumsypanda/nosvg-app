import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";

import type { ChatAssistantStatus } from "../Types/ChatAssistantStatus";
import type { ChatTokenUsage } from "./ChatTokenUsage";
import type { PersistedAssistantBlock } from "./PersistedAssistantBlock";

export interface PersistedAssistantEnvelope
{
  readonly v: 1;
  readonly text: string;
  readonly reasoning?: string;
  // Optional: envelopes persisted by older builds lack reasoning and blocks.
  readonly blocks?: readonly PersistedAssistantBlock[];
  readonly truncated?: boolean;
  readonly status: ChatAssistantStatus;
  readonly runId: string | null;
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly committedOperationIds: readonly string[];
  readonly errorMessage: string | null;
  readonly errorCode: string | null;
  readonly retryable: boolean;
  readonly usage?: ChatTokenUsage | null;
  readonly replay?: AgentTurnReplay | null;
}
