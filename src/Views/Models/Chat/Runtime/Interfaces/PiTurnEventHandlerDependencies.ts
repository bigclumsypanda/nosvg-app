import type { NoSvgAgentEventBase } from "@/Application/Agents/Interfaces/NoSvgAgentEventBase";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";

export interface PiTurnEventHandlerDependencies
{
  readonly base: NoSvgAgentEventBase;
  readonly stepLimit: number;
  readonly profileId: string;
  readonly modelId: string;
  readonly emit: (event: NoSvgAgentEvent) => void;
}
