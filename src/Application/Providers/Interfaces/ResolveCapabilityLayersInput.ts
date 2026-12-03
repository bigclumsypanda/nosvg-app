import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";

export interface ResolveCapabilityLayersInput
{
  readonly automatic?: ProviderCapabilityProfile;
  readonly overrides?: ProviderCapabilityOverrides;
}
