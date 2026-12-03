export const MCP_IMAGE_REFERENCE = Object.freeze({
  prefix: "nosvg-image:",
  encodings: ["data-uri", "base64", "mime"] as const,
  validationArgumentsMarker: "\n\nReceived arguments:",
  dataUriPattern: /data:[\w.+/-]*;base64,[A-Za-z0-9+/=]*/gu,
  base64RunPattern: /[A-Za-z0-9+/=]{48,}/gu,
});

export const MCP_IMAGE_FIELD_HINTS = Object.freeze({
  pictureName: /image|img|photo|picture|mask|reference|sketch/iu,
  notPictureName: /size|count|num|format|prompt|width|height|quality|style|ratio|seed|step|strength|type|_id$|^id$|model|guidance|scale/iu,
  pictureWords: /\b(image|picture|photo|mask)s?\b/iu,
  transferWords: /base64|data:|data ur[il]|\burl\b|upload/iu,
  base64Words: /base64/iu,
  dataUriWords: /data:|data ur[il]/iu,
  base64Name: /base64|b64/iu,
  mimeName: /mime|media_?type|content_?type/iu,
});

export const MCP_SVG_PICTURE_SIZE = Object.freeze({ minLongestSide: 1024, maxLongestSide: 4096 });

export const MCP_REFERENCE_SAFE_KEYWORDS: ReadonlySet<string> = new Set(["type", "description", "title", "examples", "x-mcp-file"]);

export const MCP_REFERENCE_ARRAY_KEYWORDS: ReadonlySet<string> = new Set(["minItems", "maxItems"]);

export const MCP_SCHEMA_COMBINATORS = ["anyOf", "oneOf", "allOf"] as const;
