import type { ProjectReferenceMediaType } from "@/Domain/Project/Types/ProjectReferenceMediaType";

export interface ProjectReferenceImage
{
  readonly bytes: Uint8Array;
  readonly mediaType: ProjectReferenceMediaType;
  readonly width: number;
  readonly height: number;
}
