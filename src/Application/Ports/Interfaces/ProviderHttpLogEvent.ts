import type { ProviderRequestOperation } from "@/Application/Ports/Types/ProviderRequestOperation";

export interface ProviderHttpLogEvent
{
  readonly requestId?: string;
  readonly providerId?: string;
  readonly method: string;
  readonly operation?: ProviderRequestOperation;
  readonly origin: string;
  readonly status?: number;
  readonly durationMs: number;
}
