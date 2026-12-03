import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

export interface PiDiscoveredModelInput
{
  readonly profileId: string;
  readonly modelId: string;
  readonly isDefault: boolean;
  readonly at: string;
  readonly existing: ProviderModelRecord | undefined;
  readonly displayName: string | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly detected: ProviderModelReasoning | null;
  readonly enrichment: ModelsDevModelMetadata | null;
}
