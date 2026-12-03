import type { RasterMediaType } from "../Types/RasterMediaType";

export interface NormalizedRaster
{
  readonly bytes: Uint8Array;
  readonly mediaType: RasterMediaType;
  readonly width: number;
  readonly height: number;
}
