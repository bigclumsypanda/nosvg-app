import type { DocumentAgentRuntimeKind } from "../Types/DocumentAgentRuntimeKind";
import type { DocumentAgentTurnOutcome } from "./DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "./DocumentAgentTurnRequest";

export interface DocumentAgentRunner
{
  readonly kind: DocumentAgentRuntimeKind;
  contextKeyFor(chatId: string): string | null;
  switchContext(chatId: string | null): void;
  runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>;
  abort(): void;
}
