import { ARTWORK_RASTER_CONFIG } from "./Config/ArtworkRasterConfig";

export class RasterTierLadder
{
  static tierFor(longSidePx: number): number | null
  {
    for (const tier of ARTWORK_RASTER_CONFIG.tiers) {
      if (tier >= longSidePx) {
        return tier;
      }
    }

    return null;
  }

  static sizeOf(frame: { readonly width: number; readonly height: number }, tier: number): { readonly width: number; readonly height: number }
  {
    const scale = tier / Math.max(frame.width, frame.height);

    return { width: Math.max(1, Math.round(frame.width * scale)), height: Math.max(1, Math.round(frame.height * scale)) };
  }
}
