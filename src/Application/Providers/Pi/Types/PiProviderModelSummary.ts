import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

import type { ProviderModelReasoning } from "./ProviderModelReasoning";

export interface PiProviderModelSummary
{
  readonly id: string;
  readonly name: string;
  readonly providerId: string;
  readonly reasoning: boolean;
  readonly reasoningConfig: ProviderModelReasoning;
  readonly imageInput: boolean;
  readonly contextWindow: number;
  readonly maxTokens: number;
  readonly thinkingLevels: readonly PiThinkingLevel[];
  readonly isDefault: boolean;
  readonly enabled: boolean;
  readonly manual: boolean;
}
