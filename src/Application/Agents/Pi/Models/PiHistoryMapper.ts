import type { Message } from "@earendil-works/pi-ai";

import { PiUsageDefaults } from "../Config/PiUsageDefaults";
import type { PiHistoryMessage } from "../Types/PiHistoryMessage";
import type { PiModel } from "../Types/PiModel";

export class PiHistoryMapper
{
  static toMessages(history: readonly PiHistoryMessage[], model: PiModel, now: () => number): Message[]
  {
    const messages: Message[] = [];
    let timestamp = now();

    for (const entry of history) {
      if (entry.role === "turn") {
        messages.push(...(entry.replay.messages as unknown as Message[]));

        continue;
      }

      if (entry.role === "system") {
        messages.push(entry.message as unknown as Message);

        continue;
      }

      if (entry.text.length === 0) {
        continue;
      }

      if (entry.role === "user") {
        messages.push({
          role: "user",
          content: [{ type: "text", text: entry.text }],
          timestamp,
        });
      } else {
        messages.push({
          role: "assistant",
          content: [{ type: "text", text: entry.text }],
          api: model.api,
          provider: model.provider,
          model: model.id,
          usage: PiUsageDefaults.empty(),
          stopReason: "stop",
          timestamp,
        });
      }

      timestamp += 1;
    }

    return messages;
  }
}
