import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import type { ChatAssistantBlock } from "../Types/ChatAssistantBlock";
import type { ChatAssistantStatus } from "../Types/ChatAssistantStatus";
import type { ChatTokenUsage } from "./ChatTokenUsage";
import type { ChatToolActivity } from "./ChatToolActivity";

export interface ChatAssistantMessage
{
  readonly id: string;
  readonly role: "assistant";
  readonly text: string;
  readonly reasoning: string;
  readonly blocks: readonly ChatAssistantBlock[];
  readonly status: ChatAssistantStatus;
  readonly truncated: boolean;
  readonly runId: string | null;
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly tools: readonly ChatToolActivity[];
  readonly error: ProviderErrorDiagnostic | null;
  readonly committedOperationIds: readonly string[];
  readonly usage?: ChatTokenUsage | null;
  readonly replay?: AgentTurnReplay | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
