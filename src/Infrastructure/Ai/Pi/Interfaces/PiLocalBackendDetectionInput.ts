import type { FetchFunction } from "@earendil-works/pi-ai";

import type { PiDiscoveredModel } from "./PiDiscoveredModel";

export interface PiLocalBackendDetectionInput
{
  readonly baseUrl: string;
  readonly models: readonly PiDiscoveredModel[];
  readonly signal?: AbortSignal;
  readonly fetch?: FetchFunction;
}
