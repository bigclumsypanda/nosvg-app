import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";

export interface CapabilityModel
{
  readonly capabilities: ProviderCapabilityProfile;
}
