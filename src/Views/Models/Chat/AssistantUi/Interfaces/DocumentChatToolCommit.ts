import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";

export interface DocumentChatToolCommit
{
  readonly toolCallId: string;
  readonly activity: ChatToolActivity;
}
