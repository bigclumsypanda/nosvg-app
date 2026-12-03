import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export class SqlRowReader
{
  static flag(value: unknown): boolean
  {
    return Number(value) === 1;
  }

  static text(value: SqlValue | undefined): string | null
  {
    if (value === null || value === undefined) {
      return null;
    }

    return String(value);
  }

  static integer(value: SqlValue | undefined): number | null
  {
    if (value === null || value === undefined) {
      return null;
    }

    return Number(value);
  }

  static requiredText(value: SqlValue | undefined, column: string): string
  {
    if (value === null || value === undefined) {
      throw new Error(`database row column '${column}' is unexpectedly null`);
    }

    return String(value);
  }
}
