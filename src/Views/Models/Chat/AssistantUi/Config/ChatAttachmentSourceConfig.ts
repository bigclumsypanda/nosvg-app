import type { RasterEncodingPolicy } from "@/Views/Lib/Raster/Interfaces/RasterEncodingPolicy";

export const CHAT_SVG_PREVIEW_ENCODING: RasterEncodingPolicy = Object.freeze({
  maxDimension: 1280,
  maxBytes: 1536 * 1024,
  jpegQuality: 0.9,
  minJpegQuality: 0.8,
  downscaleStep: 0.8,
  maxAttempts: 6,
});

export const CHAT_SVG_MEDIA_TYPE = "image/svg+xml";

export const CHAT_UNPLACEABLE_MEDIA_TYPES: readonly string[] = ["image/gif"];
