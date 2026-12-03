import type { PersistenceStatus } from "@/Application/Projects/ProjectFiles/Types/PersistenceStatus";

export interface McpOpenProject
{
  readonly name: string;
  readonly path: string | null;
  readonly unsaved: boolean;
  readonly status: PersistenceStatus;
  readonly savedAt: Date | null;
}
