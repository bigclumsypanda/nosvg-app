import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

export interface MissingProjectFiles
{
  readonly projectId: ProjectId | null;
  readonly names: readonly string[];
}
