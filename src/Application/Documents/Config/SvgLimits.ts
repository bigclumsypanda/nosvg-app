export const SVG_LIMITS = {
  maxInputBytes: 16 * 1024 * 1024,
  maxDepth: 256,
  maxElements: 200_000,
  maxAttributeLength: 4096,
  maxPathDataLength: 256 * 1024,
  maxEmbeddedRasterLength: 12 * 1024 * 1024,
  maxAttributesPerElement: 256,
  maxIdLength: 64,
  maxCssValueLength: 1024,
} as const;
