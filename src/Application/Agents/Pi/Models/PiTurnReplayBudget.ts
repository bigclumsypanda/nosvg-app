import { PI_TURN_REPLAY } from "../Config/PiTurnReplayConfig";

export class PiTurnReplayBudget
{
  static tokens(contextWindow: number): number
  {
    const share = Number.isFinite(contextWindow) && contextWindow > 0 ? Math.floor(contextWindow * PI_TURN_REPLAY.windowShare) : PI_TURN_REPLAY.minTokens;

    return Math.min(PI_TURN_REPLAY.maxTokens, Math.max(PI_TURN_REPLAY.minTokens, share));
  }

  static estimate(replay: { readonly messages: readonly unknown[] }): number
  {
    let pictures = 0;

    const text = JSON.stringify(replay.messages, (_key: string, value: unknown) => {
      if (!PiTurnReplayBudget.isPicture(value)) {
        return value;
      }

      pictures += 1;

      return null;
    });

    return Math.ceil(text.length / PI_TURN_REPLAY.charsPerToken) + pictures * PI_TURN_REPLAY.pictureTokens;
  }

  private static isPicture(value: unknown): boolean
  {
    return typeof value === "object" && value !== null && (value as Record<string, unknown>)["type"] === "image";
  }
}
