import type { RasterEncodingPolicy } from "../Interfaces/RasterEncodingPolicy";

export const IMAGE_LAYER_ENCODING: RasterEncodingPolicy = Object.freeze({
  maxDimension: 4096,
  maxBytes: 4 * 1024 * 1024,
  jpegQuality: 0.92,
  minJpegQuality: 0.8,
  downscaleStep: 0.8,
  maxAttempts: 8,
});
