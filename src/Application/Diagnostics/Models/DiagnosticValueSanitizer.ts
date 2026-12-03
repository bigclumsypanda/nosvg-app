import { REDACTED_LABEL } from "@/Application/Security/Config/RedactionConfig";
import { StringRedactor } from "@/Application/Security/Redaction/StringRedactor";

import { PRIVATE_DIAGNOSTIC_FIELDS, STRUCTURED_LOG_MAX_DEPTH, STRUCTURED_LOG_MAX_ITEMS, STRUCTURED_LOG_MAX_STRING_LENGTH } from "../Config/StructuredLoggerConfig";

export class DiagnosticValueSanitizer
{
  static sanitize(value: unknown, secrets: readonly string[] = [], depth = 0): unknown
  {
    if (depth > STRUCTURED_LOG_MAX_DEPTH) {
      return "[TRUNCATED]";
    }

    if (typeof value === "string") {
      return StringRedactor.redactString(value, secrets).slice(0, STRUCTURED_LOG_MAX_STRING_LENGTH);
    }

    if (value === null || typeof value === "number" || typeof value === "boolean") {
      return value;
    }

    if (typeof value === "bigint") {
      return String(value);
    }

    if (typeof value === "function" || typeof value === "symbol") {
      return "[OMITTED]";
    }

    if (Array.isArray(value)) {
      return value
        .slice(0, STRUCTURED_LOG_MAX_ITEMS)
        .map((entry) => DiagnosticValueSanitizer.sanitize(entry, secrets, depth + 1));
    }

    if (typeof value !== "object") {
      return "[OMITTED]";
    }

    const sanitized: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value)) {
      if (StringRedactor.isCredentialLikeField(key) || DiagnosticValueSanitizer.isPrivateDiagnosticField(key)) {
        sanitized[key] = REDACTED_LABEL;
      } else if (Object.keys(sanitized).length < STRUCTURED_LOG_MAX_ITEMS) {
        sanitized[key] = DiagnosticValueSanitizer.sanitize(entry, secrets, depth + 1);
      }
    }

    return sanitized;
  }

  static sanitizeError(error: unknown, secrets: readonly string[]): Readonly<Record<string, unknown>>
  {
    if (error instanceof Error) {
      return {
        name: error.name,
        message: StringRedactor.redactString(error.message, secrets).slice(0, STRUCTURED_LOG_MAX_STRING_LENGTH),
      };
    }

    return { value: DiagnosticValueSanitizer.sanitize(error, secrets) };
  }

  private static normalizedFieldName(name: string): string
  {
    return name.replace(/[_.-]/gu, "").toLowerCase();
  }

  private static isPrivateDiagnosticField(name: string): boolean
  {
    return PRIVATE_DIAGNOSTIC_FIELDS.has(DiagnosticValueSanitizer.normalizedFieldName(name));
  }
}
