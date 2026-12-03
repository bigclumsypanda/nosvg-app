import { PROVIDER_ERROR_CATEGORY_MAP, PROVIDER_SUGGESTED_ACTION_MAP, RETRYABLE_ERROR_CATEGORIES } from "../Config/ProviderErrorTaxonomy";
import { SENSITIVE_REQUEST_FIELDS } from "../Config/SensitiveDiagnosticFields";
import type { ProviderErrorDiagnostic } from "../Interfaces/ProviderErrorDiagnostic";
import { StringRedactor } from "../Redaction/StringRedactor";
import type { ProviderErrorCategory } from "../Types/ProviderErrorCategory";
import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderSuggestedAction } from "../Types/ProviderSuggestedAction";
import { ProviderOperationError } from "./ProviderOperationError";

export class ProviderErrorDiagnostics
{
  static asRecord(value: unknown): Readonly<Record<string, unknown>> | undefined
  {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
  }

  static stringRecord(value: unknown): Readonly<Record<string, string>> | undefined
  {
    if (value instanceof Headers) {
      const headers: Record<string, string> = {};

      value.forEach((entry, key) => {
        headers[key] = entry;
      });

      return headers;
    }

    const record = ProviderErrorDiagnostics.asRecord(value);

    if (record === undefined) {
      return undefined;
    }

    const headers: Record<string, string> = {};

    for (const [key, entry] of Object.entries(record)) {
      if (typeof entry === "string") {
        headers[key] = entry;
      }
    }

    return headers;
  }

  static statusFrom(record: Readonly<Record<string, unknown>> | undefined): number | undefined
  {
    const status = record?.["status"] ?? record?.["statusCode"];

    return typeof status === "number" ? status : undefined;
  }

  static responseHeadersFrom(record: Readonly<Record<string, unknown>> | undefined): Readonly<Record<string, string>> | undefined
  {
    return ProviderErrorDiagnostics.stringRecord(record?.["headers"]) ?? ProviderErrorDiagnostics.stringRecord(record?.["responseHeaders"]);
  }

  static responseBodyFrom(record: Readonly<Record<string, unknown>> | undefined): unknown
  {
    return record?.["body"] ?? record?.["responseBody"] ?? record?.["data"] ?? record?.["response"];
  }

  static embeddedDiagnostic(error: unknown): ProviderErrorDiagnostic | undefined
  {
    if (error instanceof ProviderOperationError) {
      return error.diagnostic;
    }

    const record = ProviderErrorDiagnostics.asRecord(error);
    const diagnostic = record?.["diagnostic"];

    return ProviderErrorDiagnostics.isProviderErrorDiagnostic(diagnostic) ? diagnostic : undefined;
  }

  static categoryForCode(code: ProviderErrorCode): ProviderErrorCategory
  {
    return PROVIDER_ERROR_CATEGORY_MAP[code];
  }

  static diagnosticAction(category: ProviderErrorCategory): ProviderSuggestedAction
  {
    return PROVIDER_SUGGESTED_ACTION_MAP[category];
  }

  static retryableForCategory(category: ProviderErrorCategory): boolean
  {
    return RETRYABLE_ERROR_CATEGORIES.has(category);
  }

  static capabilityValue(value: unknown): "tool-calling" | "image-input" | undefined
  {
    return value === "tool-calling" || value === "image-input" ? value : undefined;
  }

  static retryAfterMs(headers: Readonly<Record<string, string>> | undefined, body: unknown, nowMs: number): number | undefined
  {
    const retryAfterMilliseconds = ProviderErrorDiagnostics.numberValue(ProviderErrorDiagnostics.headerValue(headers, "retry-after-ms"));

    if (retryAfterMilliseconds !== undefined) {
      return Math.max(0, Math.round(retryAfterMilliseconds));
    }

    const retryAfter = ProviderErrorDiagnostics.headerValue(headers, "retry-after");

    if (retryAfter !== undefined) {
      const seconds = ProviderErrorDiagnostics.numberValue(retryAfter);

      if (seconds !== undefined) {
        return Math.max(0, Math.round(seconds * 1_000));
      }

      const date = Date.parse(retryAfter);

      if (!Number.isNaN(date)) {
        return Math.max(0, date - nowMs);
      }
    }

    const reset = ProviderErrorDiagnostics.numberValue(ProviderErrorDiagnostics.headerValue(headers, "x-ratelimit-reset"));

    if (reset !== undefined) {
      const resetAt = reset < 10_000_000_000 ? reset * 1_000 : reset;

      return Math.max(0, Math.round(resetAt - nowMs));
    }

    const bodyRecord = ProviderErrorDiagnostics.asRecord(body);
    const errorRecord = ProviderErrorDiagnostics.asRecord(bodyRecord?.["error"]);

    const millisecondsHint = bodyRecord?.["retry_after_ms"]
      ?? bodyRecord?.["retryAfterMs"]
      ?? errorRecord?.["retry_after_ms"]
      ?? errorRecord?.["retryAfterMs"];

    const milliseconds = ProviderErrorDiagnostics.numberValue(millisecondsHint);

    if (milliseconds !== undefined) {
      return Math.max(0, Math.round(milliseconds));
    }

    const seconds = ProviderErrorDiagnostics.numberValue(bodyRecord?.["retry_after"] ?? errorRecord?.["retry_after"]);

    return seconds === undefined ? undefined : Math.max(0, Math.round(seconds * 1_000));
  }

  static safeDiagnosticBody(body: unknown, secrets: readonly string[] | undefined): unknown
  {
    return ProviderErrorDiagnostics.limitDiagnosticPayload(StringRedactor.redactUnknown(body, secrets), 2_048);
  }

  static safeDiagnosticMessage(message: string, secrets: readonly string[] | undefined): string
  {
    const redacted = StringRedactor.redactString(message, secrets);

    return redacted
      .replace(/\b(prompt|prompts|messages|image|images|input|inputs|request[_ ]?body)\s*[:=]\s*([^,;]+)/giu, "$1: [REDACTED]")
      .slice(0, 2_048);
  }

  private static isProviderErrorDiagnostic(value: unknown): value is ProviderErrorDiagnostic
  {
    const diagnostic = ProviderErrorDiagnostics.asRecord(value);

    return diagnostic !== undefined
      && typeof diagnostic["message"] === "string"
      && typeof diagnostic["code"] === "string"
      && typeof diagnostic["retryable"] === "boolean"
      && ProviderErrorDiagnostics.asRecord(diagnostic["requestHeaders"]) !== undefined;
  }

  private static headerValue(headers: Readonly<Record<string, string>> | undefined, name: string): string | undefined
  {
    return Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];
  }

  private static numberValue(value: unknown): number | undefined
  {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value !== "string" || value.trim() === "") {
      return undefined;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private static limitDiagnosticPayload(value: unknown, maxStringLength: number): unknown
  {
    if (typeof value === "string") {
      return value.slice(0, maxStringLength);
    }

    if (Array.isArray(value)) {
      return value.slice(0, 16).map((entry) => ProviderErrorDiagnostics.limitDiagnosticPayload(entry, maxStringLength));
    }

    if (typeof value !== "object" || value === null) {
      return value;
    }

    const limited: Record<string, unknown> = {};

    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_REQUEST_FIELDS.has(key) || SENSITIVE_REQUEST_FIELDS.has(key.toLowerCase())) {
        continue;
      }

      if (Object.keys(limited).length >= 32) {
        break;
      }

      limited[key] = ProviderErrorDiagnostics.limitDiagnosticPayload(entry, maxStringLength);
    }

    return limited;
  }
}
