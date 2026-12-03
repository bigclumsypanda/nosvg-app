import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { PiDocumentAgentRunnerDependencies } from "./PiDocumentAgentRunnerDependencies";

export interface ChatAttachmentToolSetInput
{
  readonly dependencies: PiDocumentAgentRunnerDependencies;
  readonly request: DocumentAgentTurnRequest;
  readonly runScope: AgentRunScope | null;
  readonly scoped: ScopedAgentRunContext | null;
  readonly documentEngine: TransactionEngine;
  readonly documentId: string;
}
