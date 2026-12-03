export const REVISION_EVENT_MAX_AFFECTED_IDS = 12;

export const TOOL_RESULT_MESSAGE_MAX_CHARS = 500;

export const TOOL_IO_MAX_CHARS = 4000;
export const TOOL_IO_MAX_DEPTH = 3;
export const TOOL_IO_MAX_ITEMS = 16;

export const TOOL_IMAGE_PREVIEW_LABELS: Readonly<Record<string, string>> = {
  render_layer: "layerId",
  trace_outlines: "handle",
  get_trace_regions: "handle",
  compare_with_source: "handle",
  read_project_file: "name",
  view_chat_attachment: "name",
  get_reference: "name",
};

export const TOOL_IMAGE_PREVIEW_MAGNIFIED_ONLY: ReadonlySet<string> = new Set(["get_reference"]);

export const TOOL_REFERENCE_PREVIEW_MAX_ID_CHARS = 128;

export const TOOL_REFERENCE_PREVIEW_MAX_NAME_CHARS = 128;

export const TOOL_IO_REDACTED_KEYS: ReadonlySet<string> = new Set([
  "apikey",
  "api-key",
  "api_key",
  "baseurl",
  "base-url",
  "base_url",
  "credential",
  "credentials",
  "password",
  "secret",
  "secrets",
  "token",
  "tokens",
  "authorization",
  "database64",
  "dataurl",
  "modeldataurl",
  "thumbnaildataurl",
]);

export const TOOL_IO_DATA_URL = /^data:[a-z0-9/+.-]+;base64,/i;
export const TOOL_IO_BASE64_RUN = /^[A-Za-z0-9+/=]{256,}$/;
