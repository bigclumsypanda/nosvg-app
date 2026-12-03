import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

export interface PiProviderSeed
{
  readonly modelId: string;
  readonly name: string | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly reasoning: ProviderModelReasoning;
  readonly imageInput: boolean | null;
}
