export const LAYER_CLIP_ATTRIBUTE = "data-nosvg-clip-children";

export const LAYER_CLIP_PATH_ID_PREFIX = "nosvg-clip-";

export const LAYER_CLIP_SHAPES: ReadonlySet<string> = new Set(["rect", "circle", "ellipse", "path", "polygon", "polyline", "line", "text"]);

export const LAYER_CLIP_SHAPE_DROPPED_ATTRIBUTES: ReadonlySet<string> = new Set([
  "id",
  "transform",
  "transform-origin",
  "display",
  "visibility",
  "clip-path",
  "mask",
  "filter",
  "opacity",
  "style",
]);

export const LAYER_CLIP_NON_RENDERING: ReadonlySet<string> = new Set(["defs", "clipPath", "mask", "pattern", "marker", "symbol"]);

export const LAYER_CLIP_SLOT_ID_SUFFIX = "-window";
