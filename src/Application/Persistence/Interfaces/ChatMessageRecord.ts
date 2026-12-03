import type { ChatRole } from "../Types/ChatRole";

export interface ChatMessageRecord
{
  readonly id: string;
  readonly sessionId: string;
  readonly role: ChatRole;
  readonly content: string;
  readonly createdAt: string;
}
