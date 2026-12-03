import type { ChatMessageRecord } from "@/Application/Persistence/Interfaces/ChatMessageRecord";
import type { ChatRepository } from "@/Application/Persistence/Interfaces/ChatRepository";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import type { ChatAssistantMessage } from "../Interfaces/ChatAssistantMessage";
import type { ChatUserMessage } from "../Interfaces/ChatUserMessage";
import type { PersistedAssistantEnvelope } from "../Interfaces/PersistedAssistantEnvelope";
import type { PersistedToolRow } from "../Interfaces/PersistedToolRow";
import { ChatAssistantTimeline } from "../Messages/ChatAssistantTimeline";
import { ChatTextBounder } from "../Messages/ChatTextBounder";
import type { ChatAssistantStatus } from "../Types/ChatAssistantStatus";
import type { ChatMessage } from "../Types/ChatMessage";
import { ChatAssistantBlockCodec } from "./ChatAssistantBlockCodec";
import { ChatAssistantEnvelopeCodec } from "./ChatAssistantEnvelopeCodec";
import { ChatToolRowCodec } from "./ChatToolRowCodec";
import { ChatTurnReplayReader } from "./ChatTurnReplayReader";
import { ChatUserEnvelopeCodec } from "./ChatUserEnvelopeCodec";
import { ProviderErrorCodeMapper } from "./ProviderErrorCodeMapper";

export class ChatTranscriptReader
{
  private readonly chat: ChatRepository;

  constructor(chat: ChatRepository)
  {
    this.chat = chat;
  }

  async read(records: readonly ChatMessageRecord[]): Promise<readonly ChatMessage[]>
  {
    const messages: ChatMessage[] = [];

    for (const record of records) {
      if (record.role === "user") {
        messages.push(ChatTranscriptReader.readUser(record));
        continue;
      }

      if (record.role === "assistant") {
        const assistant = await this.readAssistant(record);

        if (assistant !== null) {
          messages.push(assistant);
        }
      }
    }

    return messages;
  }

  private static readUser(record: ChatMessageRecord): ChatUserMessage
  {
    const parsed = ChatUserEnvelopeCodec.parse(record.content);

    return {
      id: record.id,
      role: "user",
      text: parsed.text,
      attachments: parsed.attachments,
      createdAt: record.createdAt,
    };
  }

  private async readAssistant(record: ChatMessageRecord): Promise<ChatAssistantMessage | null>
  {
    const envelope = ChatAssistantEnvelopeCodec.parse(record.content);

    if (envelope === null) {
      return null;
    }

    const toolRows = await this.chat.listToolEvents(record.id);

    const tools = toolRows
      .map((row) => ChatToolRowCodec.parse(row.args, row.result))
      .filter((row): row is PersistedToolRow => row !== null)
      .map((row) => ChatToolRowCodec.toActivity(row));

    let status: ChatAssistantStatus = envelope.status;

    if (status === "streaming") {
      status = "interrupted";
    }

    const storedReasoning = typeof envelope.reasoning === "string" ? envelope.reasoning : "";
    const reasoning = ChatTextBounder.neutralize(storedReasoning);
    const text = ChatTextBounder.clampText(envelope.text);
    const storedBlocks = ChatAssistantBlockCodec.sanitize(envelope.blocks);
    const blocks = storedBlocks ?? ChatAssistantTimeline.fromLegacy({ reasoning, tools, text });

    return {
      id: record.id,
      role: "assistant",
      text,
      reasoning,
      blocks,
      truncated: envelope.truncated === true,
      status,
      runId: envelope.runId,
      documentId: envelope.documentId,
      chatId: envelope.chatId,
      profileId: envelope.profileId,
      modelId: envelope.modelId,
      tools,
      error: ChatTranscriptReader.error(envelope),
      committedOperationIds: [...envelope.committedOperationIds],
      usage: ChatTranscriptReader.usage(envelope),
      replay: ChatTurnReplayReader.read(envelope.replay),
      createdAt: envelope.createdAt,
      updatedAt: record.createdAt,
    };
  }

  private static error(envelope: PersistedAssistantEnvelope): ProviderErrorDiagnostic | null
  {
    if (envelope.errorMessage === null) {
      return null;
    }

    return {
      message: envelope.errorMessage,
      code: ProviderErrorCodeMapper.from(envelope.errorCode),
      requestHeaders: {},
      retryable: envelope.retryable,
    };
  }

  private static usage(envelope: PersistedAssistantEnvelope): ChatAssistantMessage["usage"]
  {
    const usage = envelope.usage;

    if (
      usage === null
      || usage === undefined
      || !Number.isFinite(usage.inputTokens)
      || usage.inputTokens < 0
      || !Number.isFinite(usage.outputTokens)
      || usage.outputTokens < 0
    ) {
      return null;
    }

    return {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalTokens: usage.inputTokens + usage.outputTokens,
    };
  }
}
