import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { DocumentChatThreadRef } from "./DocumentChatThreadRef";

export interface ScopedChatHistoryAdapterOptions
{
  readonly store: ScopedChatStore;
  readonly scope: ChatScope;
  readonly threadRef: DocumentChatThreadRef;
}
