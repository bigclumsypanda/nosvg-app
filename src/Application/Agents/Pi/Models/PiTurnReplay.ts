import type { AgentMessage } from "@earendil-works/pi-agent-core";

import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";
import { PI_TURN_REPLAY } from "../Config/PiTurnReplayConfig";
import type { PiTurnReplayContext } from "../Interfaces/PiTurnReplayContext";

// Providers sign reasoning and cache by prefix: replay byte-for-byte; skip stopped turns (unpaired calls are refused).
export class PiTurnReplay
{
  private static readonly ROLES = new Set(["system", "user", "assistant", "toolResult"]);

  static of(messages: readonly AgentMessage[], context: PiTurnReplayContext): AgentTurnReplay | null
  {
    const kept = messages.filter((message) => PiTurnReplay.ROLES.has(message.role));
    const last = kept.at(-1);

    if (last?.role !== "assistant" || last.stopReason !== "stop") {
      return null;
    }

    const serialized = JSON.stringify(kept);

    if (serialized.length > PI_TURN_REPLAY.maxChars) {
      return null;
    }

    return {
      messages: JSON.parse(serialized) as Readonly<Record<string, unknown>>[],
      ...(context.leading === null ? {} : { leading: JSON.parse(JSON.stringify(context.leading)) as Readonly<Record<string, unknown>> }),
      droppedTurns: context.droppedTurns,
    };
  }
}
