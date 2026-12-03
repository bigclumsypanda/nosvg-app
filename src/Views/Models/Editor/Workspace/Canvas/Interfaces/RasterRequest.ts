export interface RasterRequest
{
  readonly markup: string | null;
  readonly slot: string | null;
  readonly width: number;
  readonly height: number;
  readonly density: number;
  readonly priority: number;
}
