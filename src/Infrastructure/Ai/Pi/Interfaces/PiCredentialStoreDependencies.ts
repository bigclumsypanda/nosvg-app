import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";

export interface PiCredentialStoreDependencies
{
  readonly port: ProviderCredentialStorePort;
  readonly listProviderIds: () => Promise<readonly string[]>;
}
