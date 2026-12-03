import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "./ReferenceImageDefaults";

export const PICTURE_MAGNIFIER = {
  outputSide: 1024,
  maxZoom: 32,
  minRasterSide: 8,
  minVectorShare: 1 / 256,
  crispZoom: 3,
  smallPictureSide: 384,
  backdrop: "#ffffff",
  maxDataUrlChars: DEFAULT_REFERENCE_IMAGE_LIMITS.modelMaxDataUrlChars,
  jpegQualities: [0.92, 0.82, 0.7, 0.55],
  colorSampleSide: 256,
  maxColors: 8,
  minColorShare: 0.01,
  colorMergeDistance: 24,
  maxPicks: 16,
  marker: { color: "#FF00AA", halo: "#FFFFFF", radius: 9, font: "bold 18px sans-serif" },
} as const;
