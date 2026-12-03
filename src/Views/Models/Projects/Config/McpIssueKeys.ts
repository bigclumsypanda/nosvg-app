import type { McpServerIssueCode } from "@/Application/Mcp/Types/McpServerIssueCode";
import type { McpToolIssueCode } from "@/Application/Mcp/Types/McpToolIssueCode";

export const SERVER_ISSUE_KEYS = {
  "url-invalid": "url_invalid",
  "url-insecure": "url_insecure",
  "url-credentials": "url_credentials",
  "name-required": "name_required",
  "key-invalid": "id_invalid",
  "key-duplicate": "id_duplicate",
  "secret-ref-invalid": "reference_invalid",
  "timeout-invalid": "timeout_invalid",
  "server-limit-exceeded": "server_limit_exceeded",
  "connect-failed": "connect_failed",
  "auth-failed": "auth_failed",
  "oauth-requires-helper": "oauth_requires_helper",
} satisfies Record<McpServerIssueCode, string>;

export const TOOL_ISSUE_KEYS = {
  "tool-name-invalid": "tool_name_invalid",
  "tool-name-collision": "tool_name_collision",
  "schema-unsupported": "schema_unsupported",
  "tool-limit-exceeded": "tool_limit_exceeded",
} satisfies Record<McpToolIssueCode, string>;
