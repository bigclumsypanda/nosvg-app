export const EDIT_KEY_ATTRIBUTE = "data-nosvg-edit-key";

export const EDIT_LABEL_ATTRIBUTE = "data-nosvg-label";

export const EDIT_COORDINATE_PRECISION = 2;

export const EDIT_HISTORY_LIMIT = 200;

export const EDIT_OBJECT_ELEMENTS: ReadonlySet<string> = new Set(["g", "a", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "image", "use"]);

export const EDIT_SHAPE_ELEMENTS: ReadonlySet<string> = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);

export const EDIT_GROUP_ELEMENTS: ReadonlySet<string> = new Set(["g", "a"]);

export const EDIT_INHERITED_PAINT: readonly string[] = [
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-anchor",
  "visibility",
];

export const EDIT_UNGROUP_BLOCKERS: readonly string[] = ["filter", "clip-path", "mask"];

export const PATH_POINT_EPSILON = 1e-6;

export const SHAPE_GEOMETRY_ATTRIBUTES: ReadonlySet<string> = new Set(["x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "x1", "y1", "x2", "y2", "points", "pathLength"]);

export const PATH_SIMPLIFY_CONFIG = Object.freeze({
  relativeTolerance: 0.004,
  minimumTolerance: 0.05,
  curveSamples: 12,
  seamCornerDegrees: 35,
});

export const PATH_OFFSET_CONFIG = Object.freeze({
  curveSamples: 16,
  precision: 2,
  sampleStep: 1,
  fitTolerance: 0.2,
  minimumArea: 0.5,
});

export const PATH_SEGMENT_CONFIG = Object.freeze({
  hitSamples: 24,
  refineRounds: 8,
  dragEdge: 0.02,
  refitSamples: 12,
});

export const SHAPE_FACTORY_CONFIG = Object.freeze({
  spiralSamplesPerTurn: 48,
  spiralTolerance: 0.004,
});

export const ERASER_CONFIG = Object.freeze({
  trailToleranceShare: 0.25,
  maximumSegments: 400,
  curveSamples: 16,
  refitShare: 0.15,
});

export const PATH_CONTAINMENT_CURVE_STEPS = 8;
