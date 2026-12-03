import type { ProjectReferenceMediaType } from "@/Domain/Project/Types/ProjectReferenceMediaType";

export interface ProjectReferenceSummary
{
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly mediaType: ProjectReferenceMediaType;
  readonly width: number;
  readonly height: number;
  readonly byteSize: number;
  readonly position: number;
  readonly updatedAt: string;
}
