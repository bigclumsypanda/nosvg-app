import type { ProviderModelReasoning } from "./ProviderModelReasoning";

export interface PiModelSettings
{
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly reasoning: ProviderModelReasoning;
}
