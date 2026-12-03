import { RENDER_ERROR_CODES } from "@/Application/Ports/Config/RenderErrorCodes";
import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import type { RenderErrorCode } from "@/Application/Ports/Types/RenderErrorCode";
import type { SchemaIssue } from "@/Domain/Document/Interfaces/SchemaIssue";

import { DOCUMENT_STORE_ERROR_KINDS } from "./Config/DocumentStoreErrorKinds";
import { SECURITY_ERROR_CODES } from "./Config/SecurityErrorCodes";
import { DocumentStoreError } from "./DocumentStoreError";
import type { DocumentStoreErrorPayload } from "./Interfaces/DocumentStoreErrorPayload";
import type { RenderErrorPayload } from "./Interfaces/RenderErrorPayload";
import type { SecurityErrorPayload } from "./Interfaces/SecurityErrorPayload";
import type { ServiceErrorPayload } from "./Interfaces/ServiceErrorPayload";
import { SecurityError } from "./SecurityError";
import type { DocumentStoreErrorKind } from "./Types/DocumentStoreErrorKind";
import type { SaveIoKind } from "./Types/SaveIoKind";
import type { SecurityErrorCode } from "./Types/SecurityErrorCode";

export class NativeErrorMapper
{
  static fromPayload(value: unknown): Error
  {
    if (NativeErrorMapper.isRenderErrorPayload(value)) {
      return new RenderError(value.code, value.message, NativeErrorMapper.renderWarnings(value["warnings"]));
    }

    if (NativeErrorMapper.isSecurityErrorPayload(value)) {
      return new SecurityError(value.code, value.message, {
        operation: value.operation,
        detail: value.detail,
      });
    }

    if (NativeErrorMapper.isServiceErrorPayload(value)) {
      return new Error(value.message);
    }

    if (NativeErrorMapper.isDocumentStoreErrorPayload(value)) {
      const issues = Array.isArray(value["issues"]) ? (value["issues"] as SchemaIssue[]) : undefined;
      const resourceName = typeof value["name"] === "string" ? value["name"] : undefined;
      const ioKind = NativeErrorMapper.isSaveIoKind(value["ioKind"]) ? value["ioKind"] : undefined;
      const conflictModifiedAt = typeof value["modifiedAt"] === "string" ? value["modifiedAt"] : undefined;
      const conflictSizeBytes = typeof value["sizeBytes"] === "number" ? value["sizeBytes"] : undefined;
      const conflictSha256 = typeof value["sha256"] === "string" ? value["sha256"] : undefined;

      return new DocumentStoreError(value.kind, value.message, {
        issues,
        resourceName,
        ioKind,
        conflictModifiedAt,
        conflictSizeBytes,
        conflictSha256,
      });
    }

    if (typeof value === "string") {
      return SecurityError.permissionDenied(value);
    }

    return SecurityError.nativeUnavailable(NativeErrorMapper.describeMalformedPayload(value));
  }

  private static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null;
  }

  private static isOptionalString(value: unknown): value is string | undefined
  {
    return value === undefined || typeof value === "string";
  }

  private static isSecurityErrorCode(value: unknown): value is SecurityErrorCode
  {
    return typeof value === "string" && (SECURITY_ERROR_CODES as readonly string[]).includes(value);
  }

  private static isSecurityErrorPayload(value: unknown): value is SecurityErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "security"
      && NativeErrorMapper.isSecurityErrorCode(value["code"])
      && typeof value["message"] === "string"
      && NativeErrorMapper.isOptionalString(value["operation"])
      && NativeErrorMapper.isOptionalString(value["detail"])
    );
  }

  private static isServiceErrorPayload(value: unknown): value is ServiceErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "service"
      && typeof value["message"] === "string"
      && NativeErrorMapper.isOptionalString(value["operation"])
      && NativeErrorMapper.isOptionalString(value["detail"])
    );
  }

  private static describeMalformedPayload(value: unknown): string
  {
    try {
      return String(value);
    } catch {
      return "malformed native error payload";
    }
  }

  private static isDocumentStoreErrorKind(value: unknown): value is DocumentStoreErrorKind
  {
    return (
      typeof value === "string" && (DOCUMENT_STORE_ERROR_KINDS as readonly string[]).includes(value)
    );
  }

  private static isDocumentStoreErrorPayload(value: unknown): value is DocumentStoreErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    const kind = value["kind"];

    if (!NativeErrorMapper.isDocumentStoreErrorKind(kind)) {
      return false;
    }

    return typeof value["message"] === "string";
  }

  private static isSaveIoKind(value: unknown): value is SaveIoKind
  {
    return (
      value === "not_found"
      || value === "permission_denied"
      || value === "storage_full"
      || value === "already_exists"
      || value === "invalid_input"
      || value === "other"
    );
  }

  private static isRenderErrorCode(value: unknown): value is RenderErrorCode
  {
    return typeof value === "string" && (RENDER_ERROR_CODES as readonly string[]).includes(value);
  }

  private static isRenderErrorPayload(value: unknown): value is RenderErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "render"
      && NativeErrorMapper.isRenderErrorCode(value["code"])
      && typeof value["message"] === "string"
    );
  }

  private static renderWarnings(value: unknown): readonly RenderWarning[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((warning): warning is RenderWarning =>
      NativeErrorMapper.isRecord(warning)
      && typeof warning["code"] === "string"
      && typeof warning["message"] === "string"
    );
  }
}
