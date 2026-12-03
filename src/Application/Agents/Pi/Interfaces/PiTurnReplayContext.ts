import type { SystemMessage } from "@earendil-works/pi-ai";

export interface PiTurnReplayContext
{
  readonly leading: SystemMessage | null;
  readonly droppedTurns: number;
}
