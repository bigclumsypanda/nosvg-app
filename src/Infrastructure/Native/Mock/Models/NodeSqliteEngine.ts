import type { DatabaseSync } from "node:sqlite";

import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { SqlExecResult } from "@/Application/Ports/Interfaces/SqlExecResult";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

import type { MockDatabaseEngine } from "../Interfaces/MockDatabaseEngine";

export class NodeSqliteEngine implements MockDatabaseEngine
{
  private readonly db: DatabaseSync;

  constructor(database: DatabaseSync)
  {
    this.db = database;
    this.db.exec("PRAGMA foreign_keys = ON");
    this.db.exec("PRAGMA busy_timeout = 5000");
  }

  execute(sql: string, params?: readonly SqlValue[]): Promise<SqlExecResult>
  {
    const statement = this.db.prepare(sql);
    const result = statement.run(...(params ?? []));

    return Promise.resolve({
      rowsAffected: Number(result.changes),
      lastInsertId: Number(result.lastInsertRowid),
    });
  }

  select(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>
  {
    const statement = this.db.prepare(sql);
    const rows = statement.all(...(params ?? []));

    return Promise.resolve(rows.map((row) => {
      const normalized: Record<string, SqlValue> = {};

      for (const [column, value] of Object.entries(row)) {
        normalized[column] = NodeSqliteEngine.toSqlValue(value);
      }

      return normalized;
    }));
  }

  runTransaction(steps: readonly DatabaseStep[]): Promise<void>
  {
    this.db.exec("BEGIN");

    try {
      for (const step of steps) {
        const statement = this.db.prepare(step.sql);
        statement.run(...(step.params ?? []));
      }

      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }

    return Promise.resolve();
  }

  close(): Promise<void>
  {
    this.db.close();

    return Promise.resolve();
  }

  private static toSqlValue(value: unknown): SqlValue
  {
    if (value === null) {
      return null;
    }

    if (typeof value === "string" || typeof value === "number") {
      return value;
    }

    if (typeof value === "bigint") {
      return Number.isSafeInteger(value) ? Number(value) : value.toString();
    }

    return "[unexpected-row-value]";
  }
}
