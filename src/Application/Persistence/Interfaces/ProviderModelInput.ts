import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";
import type { ProviderCapabilitySource } from "@/Application/Ports/Types/ProviderCapabilitySource";
import type { ProviderModelDiscoveryStatus } from "@/Application/Ports/Types/ProviderModelDiscoveryStatus";
import type { ProviderModelMetadata } from "@/Application/Ports/Types/ProviderModelMetadata";
import type { ProviderModelSource } from "@/Application/Ports/Types/ProviderModelSource";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

export interface ProviderModelInput
{
  readonly id: string;
  readonly profileId: string;
  readonly modelId: string;
  readonly rawId?: string;
  readonly displayName?: string | null;
  readonly contextWindow?: number | null;
  readonly isDefault?: boolean;
  readonly createdAt?: string;
  readonly source?: ProviderModelSource;
  readonly discoveryStatus?: ProviderModelDiscoveryStatus;
  readonly owner?: string | null;
  readonly metadata?: ProviderModelMetadata;
  readonly capabilities?: ProviderCapabilityProfile;
  readonly automaticCapabilities?: ProviderCapabilityProfile;
  readonly capabilityOverrides?: ProviderCapabilityOverrides;
  readonly capabilityProvenance?: ProviderCapabilityProvenanceMap;
  readonly lastVerifiedAt?: string | null;
  readonly capabilitySource?: ProviderCapabilitySource;
  readonly reasoning?: ProviderModelReasoning;
  readonly discoveredAt?: string | null;
  readonly lastSeenAt?: string | null;
}
