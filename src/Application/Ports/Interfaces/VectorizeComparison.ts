import type { VectorizeRegionScore } from "./VectorizeRegionScore";

export interface VectorizeComparison
{
  readonly ssim: number;
  readonly regions: readonly VectorizeRegionScore[];
  readonly worst: readonly string[];
  readonly heatmapPngBase64?: string;
}
