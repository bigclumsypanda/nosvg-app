import type { AgentFocusPhase } from "../Types/AgentFocusPhase";

export interface AgentFocusSignal
{
  readonly toolCallId: string;
  readonly toolName: string;
  readonly phase: AgentFocusPhase;
  readonly frameId: string;
  readonly layerIds: readonly string[];
  readonly revealsArtwork: boolean;
}
