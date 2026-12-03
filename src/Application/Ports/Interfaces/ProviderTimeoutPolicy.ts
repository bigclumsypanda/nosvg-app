import type { ProviderTimeouts } from "@/Application/Ports/Interfaces/ProviderTimeouts";

export interface ProviderTimeoutPolicy
{
  readonly list: ProviderTimeouts;
  readonly stream: ProviderTimeouts;
  readonly testConnection: ProviderTimeouts;
}
