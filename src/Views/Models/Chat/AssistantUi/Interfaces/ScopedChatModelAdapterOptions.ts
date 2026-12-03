import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";

export interface ScopedChatModelAdapterOptions
{
  readonly scope: ChatScope;
  readonly runner: ChatTurnRunner;
  readonly resolveThreadId: () => Promise<string>;
}
