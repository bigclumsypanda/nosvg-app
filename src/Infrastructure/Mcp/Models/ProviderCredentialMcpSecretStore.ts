import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";

import { McpSecretKey } from "./McpSecretKey";

export class ProviderCredentialMcpSecretStore implements McpSecretStorePort
{
  private readonly store: ProviderCredentialStorePort;

  constructor(store: ProviderCredentialStorePort)
  {
    this.store = store;
  }

  async read(reference: string): Promise<string | null>
  {
    return this.store.getProviderCredential(McpSecretKey.for(reference));
  }

  async has(reference: string): Promise<boolean>
  {
    return this.store.hasProviderCredential(McpSecretKey.for(reference));
  }

  async write(reference: string, value: string): Promise<void>
  {
    await this.store.setProviderCredential(McpSecretKey.for(reference), value);
  }

  async remove(reference: string): Promise<void>
  {
    await this.store.deleteProviderCredential(McpSecretKey.for(reference));
  }
}
