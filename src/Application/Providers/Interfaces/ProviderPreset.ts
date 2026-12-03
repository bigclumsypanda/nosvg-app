import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

import type { ProviderSignIn } from "../Types/ProviderSignIn";

export interface ProviderPresetHost
{
  readonly host: string;
  readonly path: string;
}

export interface ProviderPreset
{
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
  readonly signIn: readonly ProviderSignIn[];
  readonly keyUrl?: string;
  readonly hosts?: readonly ProviderPresetHost[];
}
