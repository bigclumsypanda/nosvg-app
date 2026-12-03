import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { PiModel } from "@/Application/Agents/Pi/Types/PiModel";
import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

export class FakePiModelRuntime implements PiModelRuntime
{
  readonly streamFn: PiModelRuntime["streamFn"] = () => {
    throw new Error("FakePiModelRuntime.streamFn must not be called in this test");
  };

  resolveModel(): Promise<PiModel | null>
  {
    return Promise.resolve(null);
  }

  supportedThinkingLevels(): readonly PiThinkingLevel[]
  {
    return ["off"];
  }

  clampThinkingLevel(_model: PiModel, level: PiThinkingLevel): PiThinkingLevel
  {
    return level;
  }

  thinkingBudgets(): Promise<ThinkingBudgets | undefined>
  {
    return Promise.resolve(undefined);
  }
}
