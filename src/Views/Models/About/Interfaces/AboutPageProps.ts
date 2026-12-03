import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";

export interface AboutPageProps
{
  readonly bridge?: NativeBridge;
  readonly providerRegistry?: PiProviderRegistry;
  readonly appVersion?: string;
}
