import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";

export interface ScopedChatRuntimeOptions
{
  readonly store: ScopedChatStore;
  readonly scope: ChatScope;
  readonly defaultTitlePrefix: string;
  readonly packName: string;
  readonly runner: ChatTurnRunner;
  readonly projectFiles?: () => WorkspaceFileSink | null;
}
