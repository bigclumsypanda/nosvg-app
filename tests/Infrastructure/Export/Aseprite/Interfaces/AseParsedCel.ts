export interface AseParsedCel
{
  readonly layerIndex: number;
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
  readonly celType: number;
  readonly zIndex: number;
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;
}
