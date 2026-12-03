import type { ProviderCapabilityProvenance } from "@/Application/Ports/Types/ProviderCapabilityProvenance";

export interface ProviderCapabilityProvenanceMap
{
  readonly supportsToolCalling: ProviderCapabilityProvenance;
  readonly supportsImageInput: ProviderCapabilityProvenance;
  readonly contextWindowTokens: ProviderCapabilityProvenance;
  readonly maxOutputTokens: ProviderCapabilityProvenance;
  readonly notes: ProviderCapabilityProvenance;
}
