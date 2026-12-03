import type { ChatAssistantMessage } from "../Interfaces/ChatAssistantMessage";
import type { PersistedAssistantEnvelope } from "../Interfaces/PersistedAssistantEnvelope";
import { ChatTextBounder } from "../Messages/ChatTextBounder";
import { ChatAssistantBlockCodec } from "./ChatAssistantBlockCodec";

export class ChatAssistantEnvelopeCodec
{
  static parse(raw: string): PersistedAssistantEnvelope | null
  {
    try {
      const envelope = JSON.parse(raw) as PersistedAssistantEnvelope;

      if (envelope.v === 1 && typeof envelope.text === "string") {
        return envelope;
      }

      return null;
    } catch {
      return null;
    }
  }

  static encode(message: ChatAssistantMessage): string
  {
    const envelope: PersistedAssistantEnvelope = {
      v: 1,
      text: ChatTextBounder.clampText(message.text),
      reasoning: ChatTextBounder.neutralize(message.reasoning),
      blocks: ChatAssistantBlockCodec.encode(message.blocks),
      truncated: message.truncated,
      status: message.status,
      runId: message.runId,
      documentId: message.documentId,
      chatId: message.chatId,
      profileId: message.profileId,
      modelId: message.modelId,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      committedOperationIds: [...message.committedOperationIds],
      errorMessage: message.error?.message ?? null,
      errorCode: message.error === null ? null : String(message.error.code),
      retryable: message.error?.retryable ?? false,
      usage: message.usage ?? null,
      ...(message.replay === undefined || message.replay === null ? {} : { replay: message.replay }),
    };

    return JSON.stringify(envelope);
  }
}
