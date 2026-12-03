import type { MutableModels } from "@earendil-works/pi-ai";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { PiProviderRegistrar } from "../Models/PiProviderRegistrar";

export interface PiAuthHelperDependencies
{
  readonly models: MutableModels;
  readonly registrar: PiProviderRegistrar;
  readonly loopback: OAuthLoopbackPort;
  readonly providerHttp?: ProviderHttpPort;
}
