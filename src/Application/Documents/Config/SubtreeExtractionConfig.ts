import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";

export const DEFAULT_EMPTY_VIEWBOX: ViewBox = { minX: 0, minY: 0, width: 1, height: 1 };
export const DEFAULT_NUMBER_PRECISION = 12;

export const INHERITED_PRESENTATION_PROPERTIES = [
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "opacity",
  "color",
  "display",
  "visibility",
  "vector-effect",
  "paint-order",
  "clip-rule",
  "clip-path",
  "mask",
  "filter",
  "marker-start",
  "marker-mid",
  "marker-end",
  "flood-color",
  "flood-opacity",
  "lighting-color",
  "stop-color",
  "stop-opacity",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "font-stretch",
  "letter-spacing",
  "word-spacing",
  "text-anchor",
  "dominant-baseline",
  "shape-rendering",
  "text-rendering",
  "color-rendering",
] as const;

export const LOCAL_REFERENCE = /url\(\s*#([^\s)]+)\s*\)/g;
export const WHITESPACE_ONLY = /^\s*$/;
