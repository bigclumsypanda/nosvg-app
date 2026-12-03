import type { ContourPaint } from "../Interfaces/ContourPaint";

export const NON_PAINTING_CONTAINERS: ReadonlySet<string> = new Set([
  "defs",
  "symbol",
  "clipPath",
  "mask",
  "marker",
  "pattern",
  "linearGradient",
  "radialGradient",
  "filter",
  "title",
  "desc",
  "metadata",
]);

export const LAYER_OUTLINE_CONFIG = Object.freeze({
  selectionWidth: 1.5,
  hoverWidth: 1,
});

export const CONTOUR_INITIAL_PAINT: ContourPaint = Object.freeze({
  fill: "black",
  stroke: "none",
  strokeWidth: 1,
});
