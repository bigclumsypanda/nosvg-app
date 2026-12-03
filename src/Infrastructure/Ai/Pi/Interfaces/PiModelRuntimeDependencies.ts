import type { MutableModels } from "@earendil-works/pi-ai";

import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";

import type { PiProviderRegistrar } from "../Models/PiProviderRegistrar";

export interface PiModelRuntimeDependencies
{
  readonly models: MutableModels;
  readonly registrar: PiProviderRegistrar;
  readonly repository: ProviderRepository;
  readonly providerHttp?: ProviderHttpPort;
}
