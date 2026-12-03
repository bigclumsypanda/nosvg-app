import type { ProjectReferenceSummary } from "./ProjectReferenceSummary";

export interface ProjectReferenceLibraryState
{
  readonly enabled: boolean;
  readonly items: readonly ProjectReferenceSummary[];
  readonly totalBytes: number;
}
