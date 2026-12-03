export interface RasterEntry
{
  readonly markup: string;
  readonly slot: string | null;
  readonly tier: number;
  readonly width: number;
  readonly height: number;
  readonly aspect: number;
  image: HTMLImageElement | null;
  canvas: HTMLCanvasElement | null;
  failed: boolean;
  evicted: boolean;
  used: number;
}
