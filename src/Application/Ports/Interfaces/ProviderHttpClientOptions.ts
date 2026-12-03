import type { ProviderHttpLogger } from "@/Application/Ports/Interfaces/ProviderHttpLogger";
import type { ProviderTimeouts } from "@/Application/Ports/Interfaces/ProviderTimeouts";
import type { ProviderRequestOperation } from "@/Application/Ports/Types/ProviderRequestOperation";

export interface ProviderHttpClientOptions
{
  readonly requestId?: string;
  readonly providerId?: string;
  readonly operation?: ProviderRequestOperation;
  readonly timeouts?: ProviderTimeouts;
  readonly maxRedirections?: number;
  readonly logger?: ProviderHttpLogger;
}
