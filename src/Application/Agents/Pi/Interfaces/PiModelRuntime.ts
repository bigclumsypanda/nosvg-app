import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiModel } from "../Types/PiModel";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";

export interface PiModelRuntime
{
  readonly streamFn: StreamFn;
  resolveModel(profileId: string, modelId: string): Promise<PiModel | null>;
  supportedThinkingLevels(model: PiModel): readonly PiThinkingLevel[];
  clampThinkingLevel(model: PiModel, level: PiThinkingLevel): PiThinkingLevel;
  thinkingBudgets(profileId: string, modelId: string): Promise<ThinkingBudgets | undefined>;
}
