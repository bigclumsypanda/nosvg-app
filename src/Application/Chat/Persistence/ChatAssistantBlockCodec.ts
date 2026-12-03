import { CHAT_LIMITS } from "../Config/ChatLimits";
import type { PersistedAssistantBlock } from "../Interfaces/PersistedAssistantBlock";
import { ChatTextBounder } from "../Messages/ChatTextBounder";
import type { ChatAssistantBlock } from "../Types/ChatAssistantBlock";

export class ChatAssistantBlockCodec
{
  static sanitize(value: unknown): readonly ChatAssistantBlock[] | null
  {
    if (!Array.isArray(value)) {
      return null;
    }

    const blocks: ChatAssistantBlock[] = [];

    for (const entry of value.slice(0, 512)) {
      if (typeof entry !== "object" || entry === null) {
        continue;
      }

      const candidate = entry as Record<string, unknown>;
      const id = ChatAssistantBlockCodec.blockId(candidate.id);

      if (candidate.type === "tool") {
        if (typeof candidate.toolCallId !== "string" || candidate.toolCallId.length === 0) {
          continue;
        }

        blocks.push({ type: "tool", id, toolCallId: candidate.toolCallId.slice(0, 128) });
        continue;
      }

      if (candidate.type === "reasoning" || candidate.type === "text") {
        if (typeof candidate.text !== "string" || candidate.text.length === 0) {
          continue;
        }

        blocks.push({
          type: candidate.type,
          id,
          text: ChatAssistantBlockCodec.boundText(candidate.type, candidate.text),
        });
      }
    }

    return blocks;
  }

  static encode(blocks: readonly ChatAssistantBlock[]): PersistedAssistantBlock[]
  {
    return blocks.map((block) => ChatAssistantBlockCodec.encodeBlock(block));
  }

  private static encodeBlock(block: ChatAssistantBlock): PersistedAssistantBlock
  {
    if (block.type === "tool") {
      return { type: "tool", id: block.id, toolCallId: block.toolCallId };
    }

    return { type: block.type, id: block.id, text: block.text };
  }

  private static blockId(value: unknown): string
  {
    if (typeof value === "string" && value.length > 0) {
      return value.slice(0, 128);
    }

    return crypto.randomUUID();
  }

  private static boundText(type: "reasoning" | "text", text: string): string
  {
    if (type === "reasoning") {
      return ChatTextBounder.neutralize(text);
    }

    return ChatTextBounder.clampText(text, CHAT_LIMITS.textMaxChars);
  }
}
