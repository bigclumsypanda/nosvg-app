export interface ReferenceImageLimits
{
  readonly maxBytes: number;
  readonly maxDimension: number;
  readonly maxPixels: number;
  readonly modelMaxDimension: number;
  readonly modelMaxDataUrlChars: number;
  readonly maxImagesPerTurn: number;
}
