import type { McpSecretStorePort } from "@/Application/Mcp/Interfaces/McpSecretStorePort";

export class FakeMcpSecretStore implements McpSecretStorePort
{
  readonly values = new Map<string, string>();

  read(reference: string): Promise<string | null>
  {
    return Promise.resolve(this.values.get(reference) ?? null);
  }

  has(reference: string): Promise<boolean>
  {
    return Promise.resolve(this.values.has(reference));
  }

  write(reference: string, value: string): Promise<void>
  {
    this.values.set(reference, value);

    return Promise.resolve();
  }

  remove(reference: string): Promise<void>
  {
    this.values.delete(reference);

    return Promise.resolve();
  }
}
