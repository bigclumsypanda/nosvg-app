import { PiTurnReplayBudget } from "@/Application/Agents/Pi/Models/PiTurnReplayBudget";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";

export class PiTurnReplaySelection
{
  static select(messages: readonly ChatMessage[], budgetTokens: number): ReadonlySet<string>
  {
    const turns = PiTurnReplaySelection.turns(messages);
    const total = turns.reduce((sum, turn) => sum + turn.tokens, 0);

    if (total <= budgetTokens) {
      return new Set(turns.map((turn) => turn.id));
    }

    const step = Math.max(1, Math.floor(budgetTokens / 2));
    const dropAtLeast = Math.ceil((total - budgetTokens) / step) * step;
    const kept = new Set<string>();
    let dropped = 0;

    for (const turn of turns) {
      if (dropped < dropAtLeast) {
        dropped += turn.tokens;

        continue;
      }

      kept.add(turn.id);
    }

    return kept;
  }

  static dropped(messages: readonly ChatMessage[], kept: ReadonlySet<string>): number
  {
    return PiTurnReplaySelection.turns(messages).filter((turn) => !kept.has(turn.id)).length;
  }

  private static turns(messages: readonly ChatMessage[]): { readonly id: string; readonly tokens: number }[]
  {
    const turns: { readonly id: string; readonly tokens: number }[] = [];

    for (const [index, message] of messages.entries()) {
      const replay = message.role === "assistant" ? message.replay : null;

      if (replay !== null && replay !== undefined && messages[index - 1]?.role === "user") {
        turns.push({ id: message.id, tokens: PiTurnReplayBudget.estimate(replay) });
      }
    }

    return turns;
  }
}
