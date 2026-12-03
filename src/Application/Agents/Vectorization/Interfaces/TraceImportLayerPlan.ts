import type { TraceColorParameter } from "./TraceColorParameter";

export interface TraceImportLayerPlan
{
  readonly elementId: string;
  readonly name: string;
  readonly regions: readonly string[];
  readonly named: readonly string[];
  readonly allRegions: readonly string[];
  readonly parameters: readonly TraceColorParameter[];
}
