import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenance } from "@/Application/Ports/Types/ProviderCapabilityProvenance";

export interface NormalizeCapabilityProfileInput
{
  readonly profile?: Partial<ProviderCapabilityProfile>;
  readonly defaultProvenance?: ProviderCapabilityProvenance;
}
