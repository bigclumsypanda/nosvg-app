import type { Credential, FetchFunction } from "@earendil-works/pi-ai";

export interface PiModelDiscoveryInput
{
  readonly baseUrl: string;
  readonly credential: Credential | undefined;
  readonly signal: AbortSignal;
  readonly fetch?: FetchFunction;
}
