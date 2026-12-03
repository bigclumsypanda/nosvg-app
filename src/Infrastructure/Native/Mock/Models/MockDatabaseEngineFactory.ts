import { SecurityError } from "@/Application/Errors/SecurityError";

import type { MockDatabaseEngine } from "../Interfaces/MockDatabaseEngine";
import { NodeSqliteEngine } from "./NodeSqliteEngine";

export class MockDatabaseEngineFactory
{
  static async create(): Promise<MockDatabaseEngine>
  {
    try {
      const { DatabaseSync } = await import("node:sqlite");

      return new NodeSqliteEngine(new DatabaseSync(":memory:"));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw SecurityError.nativeUnavailable("mock SQLite engine is unavailable in this runtime (browser dev mode has no index database)", detail);
    }
  }
}
