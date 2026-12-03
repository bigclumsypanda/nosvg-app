export interface ProviderModelCacheState
{
  readonly status: "never" | "refreshing" | "success" | "empty" | "failed";
  readonly lastAttemptedAt: string | null;
  readonly lastRefreshedAt: string | null;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly modelCount: number;
}
