import { PersistenceError } from "./PersistenceError";

export class PersistenceErrorMapper
{
  static toPersistenceError(error: unknown): PersistenceError
  {
    if (error instanceof PersistenceError) {
      return error;
    }

    const message = error instanceof Error ? error.message : String(error);
    const lower = message.toLowerCase();

    if (lower.includes("locked") || lower.includes("busy")) {
      return PersistenceError.locked(message);
    }

    if (
      lower.includes("constraint")
      || lower.includes("unique")
      || lower.includes("foreign key")
      || lower.includes("syntax error")
      || lower.includes("no such table")
      || lower.includes("no such column")
      || lower.includes("has no column")
    ) {
      return PersistenceError.constraint(message);
    }

    return PersistenceError.unavailable(message);
  }
}
