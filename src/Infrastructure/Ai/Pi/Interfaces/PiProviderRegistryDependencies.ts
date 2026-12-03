import type { MutableModels } from "@earendil-works/pi-ai";

import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { PiModelVisibilityStore } from "@/Application/Providers/Pi/Models/PiModelVisibilityStore";
import type { ModelsDevCatalogClient } from "../Models/ModelsDevCatalogClient";
import type { PiProviderChangeNotifier } from "../Models/PiProviderChangeNotifier";
import type { PiProviderRegistrar } from "../Models/PiProviderRegistrar";

export interface PiProviderRegistryDependencies
{
  readonly models: MutableModels;
  readonly repository: ProviderRepository;
  readonly registrar: PiProviderRegistrar;
  readonly notifier: PiProviderChangeNotifier;
  readonly visibility: PiModelVisibilityStore;
  readonly now: () => string;
  readonly providerHttp?: ProviderHttpPort;
  readonly modelCatalog?: ModelsDevCatalogClient;
}
