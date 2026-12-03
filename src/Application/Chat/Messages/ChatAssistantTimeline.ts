import type { AssistantTimelineLegacyInput } from "../Interfaces/AssistantTimelineLegacyInput";
import type { ChatAssistantBlock } from "../Types/ChatAssistantBlock";

export class ChatAssistantTimeline
{
  static fromLegacy(input: AssistantTimelineLegacyInput): readonly ChatAssistantBlock[]
  {
    const blocks: ChatAssistantBlock[] = [];

    if (input.reasoning.length > 0) {
      blocks.push({ type: "reasoning", id: crypto.randomUUID(), text: input.reasoning });
    }

    for (const tool of input.tools) {
      blocks.push({ type: "tool", id: crypto.randomUUID(), toolCallId: tool.toolCallId });
    }

    if (input.text.length > 0) {
      blocks.push({ type: "text", id: crypto.randomUUID(), text: input.text });
    }

    return blocks;
  }
}
