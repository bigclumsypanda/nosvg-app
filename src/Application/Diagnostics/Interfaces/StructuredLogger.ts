import type { ProviderDiagnosticsSink } from "@/Application/Providers/Interfaces/ProviderDiagnosticsSink";

import type { DiagnosticLogLevel } from "../Types/DiagnosticLogLevel";
import type { StructuredLogEntry } from "./StructuredLogEntry";

export interface StructuredLogger extends ProviderDiagnosticsSink
{
  readonly entries: readonly StructuredLogEntry[];
  log(level: DiagnosticLogLevel, event: string, data?: Readonly<Record<string, unknown>>): void;
  error(event: string, error: unknown, data?: Readonly<Record<string, unknown>>): void;
  clear(): void;
}
