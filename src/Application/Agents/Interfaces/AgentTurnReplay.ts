export interface AgentTurnReplay
{
  readonly messages: readonly Readonly<Record<string, unknown>>[];
  readonly leading?: Readonly<Record<string, unknown>>;
  readonly droppedTurns?: number;
}
