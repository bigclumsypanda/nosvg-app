import type { ProjectReferenceSummary } from "./ProjectReferenceSummary";

export interface ProjectReferencePage
{
  readonly total: number;
  readonly offset: number;
  readonly items: readonly ProjectReferenceSummary[];
  readonly nextOffset: number | null;
}
