import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import type { PiAuthMethod } from "./PiAuthMethod";
import type { PiProviderAuthStatus } from "./PiProviderAuthStatus";
import type { PiProviderModelSummary } from "./PiProviderModelSummary";

export interface PiProviderSummary
{
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly isDefault: boolean;
  readonly catalogManaged: boolean;
  readonly auth: PiProviderAuthStatus;
  readonly authMethods: readonly PiAuthMethod[];
  readonly models: readonly PiProviderModelSummary[];
  readonly selectedModelId: string | null;
}
