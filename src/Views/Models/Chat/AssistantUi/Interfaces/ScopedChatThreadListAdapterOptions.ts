import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";

export interface ScopedChatThreadListAdapterOptions
{
  readonly store: ScopedChatStore;
  readonly scope: ChatScope;
  readonly defaultTitlePrefix: string;
  readonly packName: string;
}
