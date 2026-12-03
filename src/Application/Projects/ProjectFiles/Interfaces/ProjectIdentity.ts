import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

export interface ProjectIdentity
{
  readonly id: ProjectId;
  readonly name: string;
  readonly updatedAt: string;
}
