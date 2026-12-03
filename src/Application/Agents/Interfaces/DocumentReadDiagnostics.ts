export interface DocumentReadDiagnostics
{
  readonly toolName: string;
  readonly durationMs: number;
  readonly sizeBytes: number;
  readonly revision: number;
}
