import type { ProviderDiagnosticEvent } from "./ProviderDiagnosticEvent";

export interface ProviderDiagnosticsSink
{
  record(event: ProviderDiagnosticEvent): void;
}
