import type { DatabaseInfo } from "@/Application/Ports/Interfaces/DatabaseInfo";
import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { SqlExecResult } from "@/Application/Ports/Interfaces/SqlExecResult";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import type { SqlValue } from "@/Application/Ports/Types/SqlValue";
import { MockDatabaseEngineFactory } from "../Models/MockDatabaseEngineFactory";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const databaseMockMethods = {
  getInfo(this: MockNativeBridge): Promise<DatabaseInfo>
  {
    this.calls.push("getInfo");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const appDataDir = this.scopes.appDataDir ?? "/mock/app-data";

    return Promise.resolve({ path: `${appDataDir}/nosvg.db` });
  },

  async load(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("load");

    if (this.failWith !== undefined) {
      throw this.failWith;
    }

    if (this.database === null) {
      this.database = await MockDatabaseEngineFactory.create();
    }
  },

  async execute(this: MockNativeBridge, sql: string, params?: readonly SqlValue[]): Promise<SqlExecResult>
  {
    this.calls.push("execute");

    if (this.failWith !== undefined) {
      throw this.failWith;
    }

    const database = await this.ensureMockDatabase();

    return database.execute(sql, params);
  },

  async select(this: MockNativeBridge, sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>
  {
    this.calls.push("select");

    if (this.failWith !== undefined) {
      throw this.failWith;
    }

    const database = await this.ensureMockDatabase();

    return database.select(sql, params);
  },

  async runTransaction(this: MockNativeBridge, steps: readonly DatabaseStep[]): Promise<void>
  {
    this.calls.push("runTransaction");

    if (this.failWith !== undefined) {
      throw this.failWith;
    }

    const database = await this.ensureMockDatabase();

    return database.runTransaction(steps);
  },

  async close(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("close");

    if (this.failWith !== undefined) {
      throw this.failWith;
    }

    const database = this.database;
    this.database = null;

    if (database !== null) {
      await database.close();
    }
  },
};
