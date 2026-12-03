import type { ProjectReferenceMediaType } from "../Types/ProjectReferenceMediaType";

export interface ProjectReferenceSnapshot
{
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly mediaType: ProjectReferenceMediaType;
  readonly width: number;
  readonly height: number;
  readonly position: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly data: Uint8Array;
}
