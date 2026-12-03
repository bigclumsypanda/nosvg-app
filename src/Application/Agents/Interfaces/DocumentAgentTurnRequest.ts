import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";

import type { NoSvgAgentEventListener } from "../Types/NoSvgAgentEventListener";

export interface DocumentAgentTurnRequest
{
  readonly chatId: string;
  readonly prompt: string;
  readonly profileId: string;
  readonly modelId: string;
  readonly reasoningEffort?: ReasoningEffort | null;
  readonly images: readonly { readonly mediaType: string; readonly dataBase64: string }[];
  readonly attachments?: readonly ChatAttachmentRef[];
  readonly history: readonly ChatMessage[];
  readonly signal: AbortSignal;
  readonly onEvent: NoSvgAgentEventListener;
}
