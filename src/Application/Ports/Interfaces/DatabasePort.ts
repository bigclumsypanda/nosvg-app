import type { DatabaseInfo } from "@/Application/Ports/Interfaces/DatabaseInfo";
import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { SqlExecResult } from "@/Application/Ports/Interfaces/SqlExecResult";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export interface DatabasePort
{
  getInfo(): Promise<DatabaseInfo>;
  load(): Promise<void>;
  execute(sql: string, params?: readonly SqlValue[]): Promise<SqlExecResult>;
  select(sql: string, params?: readonly SqlValue[]): Promise<readonly SqlRow[]>;
  runTransaction(steps: readonly DatabaseStep[]): Promise<void>;
  close(): Promise<void>;
}
