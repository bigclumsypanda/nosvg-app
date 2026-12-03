import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { BOOLEAN_ATTRIBUTE_NAMES, COLOR_ATTRIBUTE_NAMES, ENUM_ATTRIBUTE_NAMES, NUMERIC_ATTRIBUTE_NAMES, OPACITY_ATTRIBUTE_NAMES } from "@/Domain/Parameters/Config/ParameterAttributeSets";

import type { NumberRangeFamily } from "../Types/NumberRangeFamily";

export const PARAMETER_KINDS: readonly ParameterKind[] = ["color", "opacity", "number", "boolean", "enum", "text"];

export const DEFAULT_TARGET_BY_KIND: Readonly<Record<ParameterKind, string | undefined>> = {
  color: "fill",
  opacity: "opacity",
  boolean: "display",
  text: "text",
  number: undefined,
  enum: undefined,
};

export const DEFAULT_TARGET_BY_ELEMENT: Readonly<Partial<Record<ParameterKind, ReadonlyMap<string, string>>>> = {
  color: new Map([
    ["stop", "stop-color"],
    ["feFlood", "flood-color"],
    ["feDropShadow", "flood-color"],
    ["line", "stroke"],
    ["polyline", "stroke"],
  ]),
  opacity: new Map([
    ["stop", "stop-opacity"],
    ["feFlood", "flood-opacity"],
    ["feDropShadow", "flood-opacity"],
  ]),
  number: new Map([
    ["text", "font-size"],
    ["tspan", "font-size"],
    ["circle", "r"],
    ["feGaussianBlur", "stdDeviation"],
    ["feDropShadow", "stdDeviation"],
    ["stop", "offset"],
  ]),
};

export const TARGET_ONLY_ON: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["stop-color", new Set(["stop"])],
  ["stop-opacity", new Set(["stop"])],
  ["offset", new Set(["stop"])],
  ["flood-color", new Set(["feFlood", "feDropShadow"])],
  ["flood-opacity", new Set(["feFlood", "feDropShadow"])],
  ["stdDeviation", new Set(["feGaussianBlur", "feDropShadow"])],
]);

export const NON_PAINTED_ELEMENTS: ReadonlySet<string> = new Set([
  "stop",
  "linearGradient",
  "radialGradient",
  "filter",
  "feFlood",
  "feDropShadow",
  "feGaussianBlur",
  "feOffset",
  "defs",
]);

export const TRANSFORM_TARGET_RULES: ReadonlyMap<string, readonly string[]> = new Map([
  ["translate-x", ["translate-x"]],
  ["translate-y", ["translate-y"]],
  ["rotate", ["rotate"]],
  ["scale", ["scale-x", "scale-y"]],
  ["scale-x", ["scale-x"]],
  ["scale-y", ["scale-y"]],
]);

export const PIVOTED_TRANSFORM_TARGETS: ReadonlySet<string> = new Set(["rotate", "scale", "scale-x", "scale-y"]);

export const TARGET_ALIASES: ReadonlyMap<string, string> = new Map([
  ["visible", "display"],
  ["visibility-toggle", "display"],
  ["rotation", "rotate"],
  ["angle", "rotate"],
  ["size", "scale"],
  ["blur", "stdDeviation"],
  ["std-deviation", "stdDeviation"],
  ["radius", "r"],
  ["thickness", "stroke-width"],
  ["line-width", "stroke-width"],
]);

export const TARGETS_BY_KIND: Readonly<Record<ParameterKind, ReadonlySet<string>>> = {
  color: COLOR_ATTRIBUTE_NAMES,
  opacity: OPACITY_ATTRIBUTE_NAMES,
  boolean: BOOLEAN_ATTRIBUTE_NAMES,
  enum: ENUM_ATTRIBUTE_NAMES,
  number: new Set([...NUMERIC_ATTRIBUTE_NAMES, ...TRANSFORM_TARGET_RULES.keys()]),
  text: new Set(["text"]),
};

export const NUMBER_TARGET_FALLBACKS: ReadonlyMap<string, number> = new Map([
  ["stroke-width", 1],
  ["scale", 1],
  ["scale-x", 1],
  ["scale-y", 1],
  ["font-size", 16],
]);

export const NUMBER_RANGE_FAMILIES: ReadonlyMap<string, NumberRangeFamily> = new Map([
  ["width", "length"],
  ["height", "length"],
  ["r", "length"],
  ["rx", "length"],
  ["ry", "length"],
  ["stroke-width", "length"],
  ["font-size", "length"],
  ["stdDeviation", "length"],
  ["offset", "unit"],
  ["rotate", "angle"],
  ["scale", "scale"],
  ["scale-x", "scale"],
  ["scale-y", "scale"],
]);

export const NUMBER_RANGE_LIMITS = {
  positionSpan: 100,
  lengthHeadroom: 10,
  scaleMax: 3,
  angle: 180,
} as const;

export const PARAMETER_NAME_MAX_LENGTH = 128;

export const RGB_FUNCTION_PATTERN = /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;

export const SHORT_HEX_PATTERN = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/i;

export const PLAIN_LENGTH_PATTERN = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)(?:px)?$/i;

export const KNOWN_ELEMENT_HINT_LIMIT = 16;
