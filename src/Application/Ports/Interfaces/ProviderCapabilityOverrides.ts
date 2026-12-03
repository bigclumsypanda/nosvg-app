import type { ProviderCapabilityValue } from "@/Application/Ports/Types/ProviderCapabilityValue";

export interface ProviderCapabilityOverrides
{
  readonly supportsToolCalling?: ProviderCapabilityValue;
  readonly supportsImageInput?: ProviderCapabilityValue;
  readonly contextWindowTokens?: number | null;
  readonly maxOutputTokens?: number | null;
  readonly notes?: readonly string[];
}
