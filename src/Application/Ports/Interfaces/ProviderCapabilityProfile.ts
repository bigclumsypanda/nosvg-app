import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";
import type { ProviderCapabilityValue } from "@/Application/Ports/Types/ProviderCapabilityValue";

export interface ProviderCapabilityProfile
{
  readonly supportsToolCalling: ProviderCapabilityValue;
  readonly supportsImageInput: ProviderCapabilityValue;
  readonly contextWindowTokens: number | null;
  readonly maxOutputTokens: number | null;
  readonly notes: readonly string[];
  readonly provenance?: ProviderCapabilityProvenanceMap;
  readonly lastVerifiedAt?: string | null;
}
