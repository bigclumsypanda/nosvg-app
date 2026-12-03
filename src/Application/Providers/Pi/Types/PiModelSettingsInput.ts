import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";

export interface PiModelSettingsInput
{
  readonly profileId: string;
  readonly modelId: string;
  readonly at: string;
  readonly existing: ProviderModelRecord | undefined;
  readonly settings: PiModelSettings;
}
