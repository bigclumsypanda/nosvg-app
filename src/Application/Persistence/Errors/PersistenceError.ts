import type { PersistenceErrorCode } from "../Types/PersistenceErrorCode";

export class PersistenceError extends Error
{
  readonly code: PersistenceErrorCode;
  readonly detail?: string;

  constructor(code: PersistenceErrorCode, message: string, detail?: string)
  {
    super(message);
    this.name = "PersistenceError";
    this.code = code;
    this.detail = detail;
  }

  static unavailable(detail?: string): PersistenceError
  {
    return new PersistenceError("db.unavailable", "the application index database is not available", detail);
  }

  static readonlyReadOnly(detail?: string): PersistenceError
  {
    return new PersistenceError("db.readonly", "the application index database is read-only (degraded mode)", detail);
  }

  static constraint(message: string, detail?: string): PersistenceError
  {
    return new PersistenceError("db.constraint", message, detail);
  }

  static locked(detail?: string): PersistenceError
  {
    return new PersistenceError("db.locked", "the application index database is busy/locked", detail);
  }
}
