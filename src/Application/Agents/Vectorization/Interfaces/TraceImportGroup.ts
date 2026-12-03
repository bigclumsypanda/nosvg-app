export interface TraceImportGroup
{
  readonly name: string;
  readonly regions: readonly string[];
  readonly parent?: string;
  readonly shapes?: "fit";
  readonly simplify?: number;
  readonly fill?: string;
}
