import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

export const SVG_DEFINITION_CONFIG = Object.freeze({
  defsContainerId: "nosvg-defs",
  minStops: 2,
  maxStops: 16,
  maxIdLength: 64,
  maxRegionExtent: 10,
  maxBlur: 1000,
  maxOffset: 10_000,
});

export const GRADIENT_KINDS = ["linear", "radial"] as const;

// usvg-supported primitives only, so a PNG export renders what the preview shows.
export const FILTER_KINDS = ["blur", "shadow"] as const;

export const DEFINITION_UNITS = ["objectBoundingBox", "userSpaceOnUse"] as const;

export const DEFINITION_ID_PREFIXES = Object.freeze({
  linear: "gradient",
  radial: "gradient",
  blur: "blur",
  shadow: "shadow",
});

export const DEFINITION_ID_PATTERN = /^[A-Za-z][A-Za-z0-9._-]*$/;

export const LINEAR_DEFAULTS = { x1: 0, y1: 0, x2: 0, y2: 1 };

export const RADIAL_DEFAULTS = { cx: 0.5, cy: 0.5, r: 0.5 };

export const SHADOW_REGION: Rect = { x: -0.25, y: -0.25, width: 1.5, height: 1.5 };
