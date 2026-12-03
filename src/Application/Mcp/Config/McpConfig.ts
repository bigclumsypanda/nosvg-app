import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";

// Remote HTTP/SSE only: no stdio, process spawning or host filesystem roots; bounds contain a hostile server.

export const MCP_CLIENT_NAME = "nosvg";

export const MCP_CLIENT_VERSION = "1.0.0";

export const MCP_TOOL_NAME_PREFIX = "mcp_";

export const MCP_TOOL_NAME_PATTERN = /^mcp_[A-Za-z0-9_-]+$/;

export const MCP_DEFAULT_TIMEOUT_MS = 30_000;

export const MCP_MIN_TIMEOUT_MS = 1_000;

export const MCP_MAX_TIMEOUT_MS = 300_000;

export const MCP_MAX_SERVERS_PER_PROJECT = PROJECT_LIMITS.maxMcpServersPerProject;

export const MCP_MAX_TOOLS_PER_SERVER = 128;

// Most model providers cap function/tool names at 64 characters.
export const MCP_MAX_TOOL_NAME_LENGTH = 64;

export const MCP_MAX_NAME_LENGTH = 120;

export const MCP_MAX_URL_LENGTH = 2_048;

export const MCP_MAX_SECRET_REF_LENGTH = 256;

export const MCP_MAX_RESULT_BYTES = 131_072;

export const MCP_KEPT_NOTE_MAX_BYTES = 8_192;

export const MCP_STRUCTURED_NAME_DEPTH = 4;

export const MCP_DIAGNOSTIC_MAX_CHARS = 160;

export const MCP_TRUNCATION_MARKER = "\n[result truncated]";

export const MCP_MAX_SCHEMA_BYTES = 65_536;

export const MCP_MAX_SCHEMA_DEPTH = 12;

export const MCP_MAX_SCHEMA_PROPERTIES = 256;

export const MCP_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
]);

export const MCP_LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

export const MCP_SERVER_KEY_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

export const MCP_SECRET_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;

export const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

export const TOKEN_QUERY_PATTERN = /([?&](?:access_token|token|api_key|apikey|key)=)[^&\s]+/gi;

export const MIN_KNOWN_SECRET_LENGTH = 8;

// Pi's validator cannot enforce these: reject such schemas rather than run a partly validated tool.
export const UNSUPPORTED_KEYWORDS: ReadonlySet<string> = new Set([
  "$ref",
  "$dynamicRef",
  "$recursiveRef",
  "$defs",
  "definitions",
  "patternProperties",
  "dependentSchemas",
  "dependentRequired",
  "propertyNames",
  "unevaluatedProperties",
  "unevaluatedItems",
  "if",
  "then",
  "else",
  "not",
  "contains",
  "prefixItems",
]);

export const JSON_TYPES: ReadonlySet<string> = new Set(["object", "array", "string", "number", "integer", "boolean", "null"]);

export const MCP_RECONNECT = {
  initialDelayMs: 1_000,
  growFactor: 2,
  maxDelayMs: 30_000,
  stableAfterMs: 30_000,
  turnWaitMs: 3_000,
} as const;
