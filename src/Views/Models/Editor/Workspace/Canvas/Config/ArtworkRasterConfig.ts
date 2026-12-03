export const ARTWORK_RASTER_CONFIG = Object.freeze({
  tiers: Object.freeze([128, 192, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096]),
  budgetBytes: 256 * 1024 * 1024,
  bytesPerPixel: 4,
  sliceMs: 8,
  maxDecoding: 6,
  aspectTolerance: 0.005,
});
