import type { DiagnosticLogLevel } from "../Types/DiagnosticLogLevel";

export interface StructuredLogEntry
{
  readonly timestamp: string;
  readonly level: DiagnosticLogLevel;
  readonly event: string;
  readonly data: Readonly<Record<string, unknown>>;
}
