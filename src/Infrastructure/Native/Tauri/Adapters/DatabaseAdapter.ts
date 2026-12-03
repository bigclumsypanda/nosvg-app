import { invoke } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import { SecurityError } from "@/Application/Errors/SecurityError";
import type { DatabaseInfo } from "@/Application/Ports/Interfaces/DatabaseInfo";
import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";
import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { SqlExecResult } from "@/Application/Ports/Interfaces/SqlExecResult";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export class DatabaseAdapter
{
  static create(): DatabasePort
  {
    let database: Database | null = null;
    let databaseInfo: DatabaseInfo | null = null;

    async function getInfo(): Promise<DatabaseInfo>
    {
      if (databaseInfo !== null) {
        return databaseInfo;
      }

      try {
        const info = await invoke<DatabaseInfo>("app.database_info");
        databaseInfo = info;

        return info;
      } catch (error) {
        throw NativeErrorMapper.fromPayload(error);
      }
    }

    async function load(): Promise<void>
    {
      const info = await getInfo();

      if (database !== null) {
        return;
      }

      try {
        // Keep `sqlite:<absolute path>`: the plugin resolves it verbatim (an absolute path replaces its base directory).
        database = await Database.load(`sqlite:${info.path}`);
      } catch (error) {
        throw NativeErrorMapper.fromPayload(error);
      }
    }

    async function ensureDatabase(): Promise<Database>
    {
      if (database === null) {
        await load();
      }

      if (database === null) {
        throw SecurityError.nativeUnavailable("application database failed to open; run load() first");
      }

      return database;
    }

    return {
      getInfo,
      load,

      async execute(sql: string, params?: readonly SqlValue[]): Promise<SqlExecResult>
      {
        try {
          const connection = await ensureDatabase();
          const result = await connection.execute(sql, [...(params ?? [])]);

          return { rowsAffected: result.rowsAffected, lastInsertId: result.lastInsertId ?? null };
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async select(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>
      {
        try {
          const connection = await ensureDatabase();

          return await connection.select<SqlRow[]>(sql, [...(params ?? [])]);
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async runTransaction(steps: readonly DatabaseStep[]): Promise<void>
      {
        try {
          await ensureDatabase();

          await invoke<void>("db.transaction", {
            request: { steps: steps.map((step) => ({ sql: step.sql, params: step.params ?? [] })) },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async close(): Promise<void>
      {
        const connection = database;
        database = null;

        if (connection === null) {
          return;
        }

        try {
          await connection.close();
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
