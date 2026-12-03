export type McpServerIssueCode =
  | "url-invalid"
  | "url-insecure"
  | "url-credentials"
  | "name-required"
  | "key-invalid"
  | "key-duplicate"
  | "secret-ref-invalid"
  | "timeout-invalid"
  | "server-limit-exceeded"
  | "connect-failed"
  | "auth-failed"
  | "oauth-requires-helper";
