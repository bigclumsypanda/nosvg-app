import type { ProjectMcpServerInput } from "./ProjectMcpServerInput";
import type { ProjectMcpServerRecord } from "./ProjectMcpServerRecord";

export interface ProjectMcpServerRepository
{
  list(projectId: string): Promise<readonly ProjectMcpServerRecord[]>;
  get(id: string): Promise<ProjectMcpServerRecord | null>;
  findByKey(projectId: string, stableKey: string): Promise<ProjectMcpServerRecord | null>;
  save(input: ProjectMcpServerInput): Promise<void>;
  remove(projectId: string, id: string): Promise<void>;
}
