import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderRetryPolicy } from "@/Application/Ports/Interfaces/ProviderRetryPolicy";
import type { ProviderTimeoutPolicy } from "@/Application/Ports/Interfaces/ProviderTimeoutPolicy";
import type { ProviderTrustRules } from "@/Application/Ports/Interfaces/ProviderTrustRules";
import type { ProviderAuthMode } from "@/Application/Ports/Types/ProviderAuthMode";
import type { ProviderCustomHeaders } from "@/Application/Ports/Types/ProviderCustomHeaders";
import type { ProviderEndpointMode } from "@/Application/Ports/Types/ProviderEndpointMode";
import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export interface ProviderProfile
{
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly credentialRef?: string;
  readonly endpointMode?: ProviderEndpointMode;
  readonly authMode?: ProviderAuthMode;
  readonly customHeaders?: ProviderCustomHeaders;
  readonly supportsModelListing?: boolean;
  readonly timeouts?: ProviderTimeoutPolicy;
  readonly retries?: ProviderRetryPolicy;
  readonly trust?: ProviderTrustRules;
  readonly capabilityOverrides?: Readonly<Record<string, ProviderCapabilityOverrides>>;
}
