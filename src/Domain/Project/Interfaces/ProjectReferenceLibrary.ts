import type { ProjectReferenceSnapshot } from "./ProjectReferenceSnapshot";

export interface ProjectReferenceLibrary
{
  readonly enabled: boolean;
  readonly items: readonly ProjectReferenceSnapshot[];
}
