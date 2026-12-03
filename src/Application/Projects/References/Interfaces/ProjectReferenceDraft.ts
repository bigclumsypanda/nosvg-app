import type { ProjectReferenceImage } from "./ProjectReferenceImage";

export interface ProjectReferenceDraft
{
  readonly name: string;
  readonly description: string;
  readonly image: ProjectReferenceImage | null;
}
