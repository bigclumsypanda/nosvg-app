export const PARAMETER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export const MAX_PARAMETER_ID_LENGTH = 64;

export const COLOR_PATTERN = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;

export const MAX_TEXT_VALUE_LENGTH = 4096;

export const STEP_EPSILON = 1e-9;

export const NUMERIC_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set([
  "x",
  "y",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x1",
  "y1",
  "x2",
  "y2",
  "stroke-width",
  "stroke-dashoffset",
  "font-size",
  "letter-spacing",
  "offset",
  "stdDeviation",
  "dx",
  "dy",
]);

export const COLOR_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(["fill", "stroke", "color", "stop-color", "flood-color"]);

export const OPACITY_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(["opacity", "fill-opacity", "stroke-opacity", "stop-opacity", "flood-opacity"]);

export const BOOLEAN_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(["display", "visibility"]);

export const ENUM_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set([
  "display",
  "visibility",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "font-weight",
  "font-style",
  "font-family",
  "text-anchor",
]);

export const TEXT_ELEMENTS: ReadonlySet<string> = new Set(["text", "tspan", "title", "desc"]);
