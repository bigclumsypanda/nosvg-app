import type { ProviderType } from "../Types/ProviderType";

export interface ProviderProfileRecord
{
  readonly id: string;
  readonly name: string;
  readonly providerType: ProviderType;
  readonly baseUrl: string;
  readonly isDefault: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}
