export interface TraceRegionQuery
{
  readonly within?: string;
  readonly offset: number;
  readonly limit: number;
  readonly box?: readonly [number, number, number, number];
  readonly minArea?: number;
}
