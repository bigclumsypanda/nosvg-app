import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

export const RASTER_EXPORT_LIMITS = Object.freeze({
  maxDimension: 16_384,
  maxPixels: 64 * 1024 * 1024,
  maxMemoryBytes: 256 * 1024 * 1024,
  bytesPerPixel: 4,
  encoderBytesPerPixel: 4,
  fixedOverheadBytes: 1024 * 1024,
});

export const DEFAULT_RASTER_BACKGROUND: RenderBackground = Object.freeze({
  kind: "transparent",
});
