export const MAX_GENERATED_LAYERS = 256;
export const MAX_PREVIEW_DIMENSION = 2048;
export const MAX_U32 = 4_294_967_295;
export const DEFAULT_CANVAS_SIZE = 100;
export const DEFAULT_PRESERVE_ASPECT_RATIO = "xMidYMid meet";
export const SUPPORTED_UNITS = new Set(["px", "mm", "cm", "in", "pt", "pc", "%"]);
export const NON_GRAPHICAL_ELEMENTS = new Set(["defs", "title", "desc", "metadata"]);
export const PRESENTATION_ATTRIBUTES = new Set([
  "clip-path",
  "display",
  "fill",
  "filter",
  "mask",
  "opacity",
  "stroke",
  "style",
  "transform",
  "visibility",
]);
export const ALIGNMENTS = new Set([
  "xMinYMin",
  "xMidYMin",
  "xMaxYMin",
  "xMinYMid",
  "xMidYMid",
  "xMaxYMid",
  "xMinYMax",
  "xMidYMax",
  "xMaxYMax",
]);
