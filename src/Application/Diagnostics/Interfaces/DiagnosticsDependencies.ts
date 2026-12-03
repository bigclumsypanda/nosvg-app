import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";

import type { StructuredLogger } from "./StructuredLogger";

export interface DiagnosticsDependencies
{
  readonly bridge: NativeBridge;
  readonly preferences: PreferencesService;
  readonly providerRegistry?: PiProviderRegistry;
  readonly logger?: StructuredLogger;
  readonly now?: () => Date;
}
