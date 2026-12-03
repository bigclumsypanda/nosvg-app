export const DEFAULT_STRUCTURED_LOGGER_MAX_ENTRIES = 256;
export const STRUCTURED_LOG_MAX_DEPTH = 5;
export const STRUCTURED_LOG_MAX_ITEMS = 32;
export const STRUCTURED_LOG_MAX_STRING_LENGTH = 2_048;

export const PRIVATE_DIAGNOSTIC_FIELDS: ReadonlySet<string> = new Set([
  "prompt",
  "prompts",
  "messages",
  "messagecontent",
  "content",
  "reference",
  "references",
  "artwork",
  "svg",
  "requestbody",
  "responsebody",
  "input",
  "inputs",
  "image",
  "images",
  "audio",
]);
