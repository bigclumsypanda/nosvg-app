export const STRING = { type: "string" };
export const OPTIONAL_STRING = { type: "string" };
export const OPTIONAL_FRAME_ID = {
  type: "string",
  description: "Omit for the default frame.",
};
export const INTEGER_DEPTH = { type: "integer", minimum: 1, maximum: 10 };
export const POSITIVE_NUMBER = { type: "number", exclusiveMinimum: 0 };
export const OPTIONAL_BOOLEAN = { type: "boolean" };
export const OPTIONAL_LIMIT_500 = { type: "integer", minimum: 1, maximum: 500 };
export const OPTIONAL_LIMIT_20 = { type: "integer", minimum: 1, maximum: 20 };
export const OPTIONAL_RENDER_DIMENSION = { type: "integer", minimum: 1 };
export const NON_NEGATIVE_INTEGER = { type: "integer", minimum: 0 };
export const PARAMETERS = {
  type: "array",
  maxItems: 64,
  description: 'Inspector controls; see "# Parameters".',
  items: {
    type: "object",
    properties: {
      id: { type: "string", description: "Unique in the frame." },
      name: { type: "string", description: "In English." },
      kind: { type: "string", enum: ["color", "opacity", "number", "boolean", "enum", "text"] },
      element: { anyOf: [{ type: "string" }, { type: "array", items: { type: "string" } }] },
      attribute: { type: "string" },
      min: { type: "number" },
      max: { type: "number" },
      options: { type: "array", items: { type: "string" } },
      pivot: { type: "array", items: { type: "number" }, description: "[x, y] rotation/scale center." },
    },
    required: ["id", "name", "kind", "element"],
  },
};
export const PARAMETER_IDS = { type: "array", maxItems: 64, items: { type: "string" } };
export const OPTIONAL_ATTRIBUTES = { type: "object", additionalProperties: { type: ["string", "null"] } };
export const OPTIONAL_PARENT_ID = { type: ["string", "null"], description: "Omit or null for the frame root." };
export const LAYER_PATCH_EDITS = {
  type: "array",
  minItems: 1,
  maxItems: 32,
  items: {
    type: "object",
    properties: {
      oldText: { type: "string", description: "Exact text from the layer svg; must appear there once." },
      newText: { type: "string", description: 'Replacement text; "" deletes oldText.' },
    },
    required: ["oldText", "newText"],
    additionalProperties: false,
  },
};
export const LAYER_SHAPE_CHANGES = {
  type: "array",
  minItems: 1,
  maxItems: 32,
  items: {
    type: "object",
    properties: {
      action: { type: "string", enum: ["replace", "insert", "remove", "split", "thickness"] },
      id: {
        type: "string",
        description:
          "replace/remove/split/thickness: id of the shape. split turns a compound <path> into a <g> keeping its id, attributes and controls, with one path per separate shape (id-1, id-2, ...).",
      },
      by: {
        type: "number",
        description:
          "thickness: units added to a line's width, negative makes it thinner (-2 = 2 thinner). A stroked shape changes stroke-width; a filled path such as a traced line shrinks or grows on both edges along its whole length; a group changes every shape in it.",
      },
      svg: { type: "string", description: 'replace/insert: one SVG element, e.g. <circle id="nail-1" cx="10" cy="10" r="2" fill="#999"/>' },
      into: { type: "string", description: "insert: id of a <g> in the layer to insert into; default the layer." },
      before: { type: "string", description: "insert: id of a sibling to insert before (paints under it); default on top." },
    },
    required: ["action"],
    additionalProperties: false,
  },
};
export const SVG_FRAGMENT = { type: "string", description: 'Fragment in frame coordinates, e.g. <g><rect id="door-body" x="10" y="20" width="30" height="50" fill="#8B4513"/></g>' };
export const PARAMETER_VALUE = { type: ["string", "number", "boolean"], description: 'New value, e.g. "#FF0000" for a color.' };
export const OPTIONAL_SORTING_LAYER = {
  type: ["string", "null"],
  description: "Sorting layer id or name; null inherits from the parent.",
};
export const OPTIONAL_SORTING_ORDER = {
  type: ["integer", "null"],
  minimum: -32767,
  maximum: 32767,
  description: "Higher paints on top inside the sorting layer; null inherits from the parent.",
};
export const OPTIONAL_TRANSFORM = { type: "string", minLength: 1, maxLength: 2048 };
export const VIEWBOX_STRING = { type: "string", minLength: 1, maxLength: 256 };

export const CREDENTIAL_LIKE_KEYS: ReadonlySet<string> = new Set([
  "apikey",
  "api-key",
  "api_key",
  "baseurl",
  "base-url",
  "base_url",
  "credential",
  "credentials",
  "secret",
  "secrets",
  "token",
  "tokens",
  "password",
  "authorization",
]);

export const ALIGN_LAYER_IDS = { type: "array", minItems: 1, maxItems: 50, items: { type: "string" } };
export const ALIGN_MODE = {
  type: "string",
  enum: ["left", "horizontal-center", "right", "top", "vertical-center", "bottom"],
  description: "Edge or center the layers line up on.",
};
export const DISTRIBUTE_AXIS = {
  type: "string",
  enum: ["horizontal", "vertical"],
  description: "Equal gaps along this axis (3+ layers).",
};
export const ALIGN_RELATIVE_TO = {
  type: "string",
  description: '"selection" (default: the listed layers\' box), "frame", or a layer id that stays put.',
};
export const OPTIONAL_TARGET_FRAME_ID = {
  type: "string",
  description: "Frame of the pack that receives the copy; omit to copy within the frame.",
};
export const GRADIENT_STOPS = {
  type: "array",
  minItems: 2,
  maxItems: 16,
  description: 'Color stops, e.g. [{"offset": 0, "color": "#87CEEB"}, {"offset": 1, "color": "#FFFFFF"}].',
  items: {
    type: "object",
    properties: {
      offset: { type: "number", minimum: 0, maximum: 1 },
      color: { type: "string" },
      opacity: { type: "number", minimum: 0, maximum: 1 },
    },
    required: ["offset", "color"],
  },
};
export const GRADIENT_UNITS = {
  type: "string",
  enum: ["objectBoundingBox", "userSpaceOnUse"],
  description: "objectBoundingBox (default, 0..1 of each shape) or userSpaceOnUse (frame coordinates).",
};
export const GRADIENT_COORDINATE = { type: "number" };
export const OPTIONAL_DIMENSION = { type: "number", minimum: 8, maximum: 16384 };
export const OPTIONAL_COORD = { type: "number", minimum: -1000000, maximum: 1000000 };
export const ALIGN_MODES: readonly string[] = ["left", "horizontal-center", "right", "top", "vertical-center", "bottom"];
export const DISTRIBUTE_AXES: readonly string[] = ["horizontal", "vertical"];
