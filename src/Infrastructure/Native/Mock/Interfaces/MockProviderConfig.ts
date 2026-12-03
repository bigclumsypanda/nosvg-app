import type { ProviderHttpResponse } from "@/Application/Ports/Interfaces/ProviderHttpResponse";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";

export interface MockProviderConfig
{
  readonly policy?: ProviderDestinationPolicy;
  readonly response?: ProviderHttpResponse;
  readonly fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}
