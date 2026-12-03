export interface RasterEncodingPolicy
{
  readonly maxDimension: number;
  readonly maxBytes: number;
  readonly jpegQuality: number;
  readonly minJpegQuality: number;
  readonly downscaleStep: number;
  readonly maxAttempts: number;
}
