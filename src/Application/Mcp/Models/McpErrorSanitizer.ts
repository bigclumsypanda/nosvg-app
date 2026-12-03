import { BEARER_PATTERN, MIN_KNOWN_SECRET_LENGTH, TOKEN_QUERY_PATTERN } from "../Config/McpConfig";

// MCP errors can echo headers/URLs; pass resolved secrets as known so their literal values are always redacted.
export class McpErrorSanitizer
{
  static message(error: unknown, knownSecrets: readonly (string | null)[] = []): string
  {
    const raw = error instanceof Error ? error.message : String(error);

    const withKnownSecretsRedacted = knownSecrets.reduce<string>((message, secret) => {
      if (secret === null || secret.length < MIN_KNOWN_SECRET_LENGTH) {
        return message;
      }

      return message.split(secret).join("[redacted]");
    }, raw);

    return McpErrorSanitizer.redact(withKnownSecretsRedacted).slice(0, 500);
  }

  static redact(text: string): string
  {
    return text.replace(BEARER_PATTERN, "Bearer [redacted]").replace(TOKEN_QUERY_PATTERN, "$1[redacted]");
  }
}
