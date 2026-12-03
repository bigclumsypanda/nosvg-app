import type { StreamFn } from "@earendil-works/pi-agent-core";

export interface PiAgentEngineDependencies
{
  readonly streamFn: StreamFn;
  readonly allowedToolNames?: ReadonlySet<string>;
  readonly maxSteps?: number;
  readonly now?: () => number;
}
