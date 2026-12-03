import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ModelCatalogPort } from "@/Application/Ports/Interfaces/ModelCatalogPort";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { PiAuthHelperPort } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import type { PiModelVisibilityStorage } from "@/Application/Providers/Pi/Interfaces/PiModelVisibilityStorage";

export interface PiRuntimeDependencies
{
  readonly repository: ProviderRepository;
  readonly credentialPort: ProviderCredentialStorePort;
  readonly providerHttp?: ProviderHttpPort;
  readonly modelCatalog?: ModelCatalogPort;
  readonly helper?: PiAuthHelperPort | null;
  readonly loopback?: OAuthLoopbackPort;
  readonly now?: () => string;
  readonly modelVisibilityStorage?: PiModelVisibilityStorage;
}
