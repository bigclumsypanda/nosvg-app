import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";

export interface McpServerActivityEntry
{
  readonly callId: string;
  readonly clientName: string | null;
  readonly receivedAt: number;
  readonly activity: ChatToolActivity;
}
