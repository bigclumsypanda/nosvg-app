import type { ChatRole } from "../Types/ChatRole";
import type { ChatToolEventInput } from "./ChatToolEventInput";

export interface ChatMessageInput
{
  readonly id: string;
  readonly role: ChatRole;
  readonly content: string;
  readonly createdAt: string;
  readonly toolEvents?: readonly ChatToolEventInput[];
}
