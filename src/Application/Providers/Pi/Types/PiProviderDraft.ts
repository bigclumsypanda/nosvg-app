import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export interface PiProviderDraft
{
  readonly id: string | null;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly baseUrl: string;
}
