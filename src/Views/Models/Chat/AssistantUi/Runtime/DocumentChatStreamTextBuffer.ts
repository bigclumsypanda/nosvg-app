import type { ThreadAssistantMessagePart } from "@assistant-ui/react";

import { ChatTextBounder } from "@/Application/Chat/Messages/ChatTextBounder";

export class DocumentChatStreamTextBuffer
{
  private readonly rawText = new Map<number, string>();
  private readonly staleParts = new Set<number>();

  append(parts: ThreadAssistantMessagePart[], type: "text" | "reasoning", delta: string): void
  {
    const lastIndex = parts.length - 1;

    if (parts[lastIndex]?.type !== type) {
      parts.push({ type, text: "" });
      this.rawText.set(lastIndex + 1, delta);
      this.staleParts.add(lastIndex + 1);

      return;
    }

    this.rawText.set(lastIndex, `${this.rawText.get(lastIndex) ?? ""}${delta}`);
    this.staleParts.add(lastIndex);
  }

  flush(parts: ThreadAssistantMessagePart[]): void
  {
    for (const index of this.staleParts) {
      const part = parts[index];

      if (part?.type === "text" || part?.type === "reasoning") {
        parts[index] = { ...part, text: ChatTextBounder.neutralize(this.rawText.get(index) ?? "") };
      }
    }

    this.staleParts.clear();
  }
}
