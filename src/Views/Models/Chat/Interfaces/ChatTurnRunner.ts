import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { DocumentChatTurnOutcome } from "../Types/DocumentChatTurnOutcome";
import type { DocumentChatTurnRequest } from "../Types/DocumentChatTurnRequest";

export interface ChatTurnRunner
{
  readonly kind?: DocumentAgentRuntimeKind;
  readonly switchContext: (chatId: string | null) => void;
  readonly runTurn: (request: DocumentChatTurnRequest) => Promise<DocumentChatTurnOutcome>;
}
