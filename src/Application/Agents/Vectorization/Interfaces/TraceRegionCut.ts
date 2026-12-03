export interface TraceRegionCut
{
  readonly region: string;
  readonly by: readonly string[];
  readonly removed: number;
}
