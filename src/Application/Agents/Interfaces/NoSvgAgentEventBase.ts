import type { NoSvgAgentMode } from "../Types/NoSvgAgentMode";

export interface NoSvgAgentEventBase
{
  readonly agentId: string;
  readonly mode: NoSvgAgentMode;
  readonly contextKey: string;
  readonly turnId: string;
}
