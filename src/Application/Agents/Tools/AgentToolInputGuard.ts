import { CREDENTIAL_LIKE_KEYS } from "../Config/ToolSchemaFragments";
import type { NoSvgToolValidation } from "../Types/NoSvgToolValidation";

// Schemas are not a permission check: this guard runs before every handler on every transport.
export class AgentToolInputGuard
{
  static validateRecord(name: string, input: unknown): Record<string, unknown> | string
  {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return `${name}: input must be an object`;
    }

    if (AgentToolInputGuard.hasCredentialLikeKey(input, 0)) {
      return `${name}: input must not contain credentials, API keys or base URLs`;
    }

    return input as Record<string, unknown>;
  }

  static fail(reason: string): NoSvgToolValidation
  {
    return { ok: false, reason };
  }

  private static hasCredentialLikeKey(value: unknown, depth: number): boolean
  {
    if (depth > 3 || value === null || typeof value !== "object") {
      return false;
    }

    for (const [key, entry] of Object.entries(value)) {
      if (CREDENTIAL_LIKE_KEYS.has(key.toLowerCase())) {
        return true;
      }

      if (AgentToolInputGuard.hasCredentialLikeKey(entry, depth + 1)) {
        return true;
      }
    }

    return false;
  }
}
