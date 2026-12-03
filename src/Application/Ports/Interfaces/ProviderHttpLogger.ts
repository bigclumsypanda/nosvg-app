import type { ProviderHttpLogEvent } from "@/Application/Ports/Interfaces/ProviderHttpLogEvent";

export interface ProviderHttpLogger
{
  // Metadata only: headers and bodies are intentionally absent.
  onResponse(event: ProviderHttpLogEvent): void;
}
