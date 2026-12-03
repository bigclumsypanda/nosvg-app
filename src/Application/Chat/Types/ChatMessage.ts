import type { ChatAssistantMessage } from "../Interfaces/ChatAssistantMessage";
import type { ChatUserMessage } from "../Interfaces/ChatUserMessage";

export type ChatMessage = ChatUserMessage | ChatAssistantMessage;
