import type { ProviderModelCacheState } from "@/Application/Ports/Interfaces/ProviderModelCacheState";

export interface ProviderModelCacheStateInput
{
  readonly status: ProviderModelCacheState["status"];
  readonly lastAttemptedAt?: string | null;
  readonly lastRefreshedAt?: string | null;
  readonly errorCode?: string | null;
  readonly errorMessage?: string | null;
  readonly modelCount?: number;
}
