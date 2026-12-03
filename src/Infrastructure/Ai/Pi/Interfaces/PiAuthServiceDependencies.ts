import type { CredentialStore, MutableModels } from "@earendil-works/pi-ai";

import type { PiAuthHelperPort } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import type { PiProviderChangeNotifier } from "../Models/PiProviderChangeNotifier";
import type { PiProviderRegistrar } from "../Models/PiProviderRegistrar";

export interface PiAuthServiceDependencies
{
  readonly models: MutableModels;
  readonly credentials: CredentialStore;
  readonly registrar: PiProviderRegistrar;
  readonly notifier: PiProviderChangeNotifier;
  readonly helper?: PiAuthHelperPort;
}
