import type { SecurityErrorCode } from "./Types/SecurityErrorCode";

export class SecurityError extends Error
{
  readonly code: SecurityErrorCode;
  readonly operation?: string;
  readonly detail?: string;

  constructor(code: SecurityErrorCode, message: string, options: { readonly operation?: string; readonly detail?: string } = {})
  {
    super(message);
    this.name = "SecurityError";
    this.code = code;
    this.operation = options.operation;
    this.detail = options.detail;
  }

  static permissionDenied(message: string, detail?: string): SecurityError
  {
    return new SecurityError("permission.denied", message, { detail });
  }

  static pathOutsideScope(message: string, operation?: string, detail?: string): SecurityError
  {
    return new SecurityError("path.outside_scope", message, { operation, detail });
  }

  static invalidDestination(message: string, detail?: string): SecurityError
  {
    return new SecurityError("destination.invalid", message, { detail });
  }

  static nativeUnavailable(message: string, detail?: string): SecurityError
  {
    return new SecurityError("native.unavailable", message, { detail });
  }
}
