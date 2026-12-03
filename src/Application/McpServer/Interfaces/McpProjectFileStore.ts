import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface McpProjectFileStore
{
  add(name: string, bytes: Uint8Array): Promise<WorkspaceFile>;
}
