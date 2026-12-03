export interface VectorizeCompareRequest
{
  readonly handle: string;
  readonly renderedPngBase64: string;
  readonly heatmap?: boolean;
  readonly requestId?: string;
}
