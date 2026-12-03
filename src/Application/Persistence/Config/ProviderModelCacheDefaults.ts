import type { ProviderModelCacheState } from "@/Application/Ports/Interfaces/ProviderModelCacheState";

export const EMPTY_MODEL_CACHE_STATE: ProviderModelCacheState = {
  status: "never",
  lastAttemptedAt: null,
  lastRefreshedAt: null,
  errorCode: null,
  errorMessage: null,
  modelCount: 0,
};
