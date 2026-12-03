import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";
import type { ProjectReferencePage } from "@/Application/Projects/References/Interfaces/ProjectReferencePage";
import type { ProjectReferenceSummary } from "@/Application/Projects/References/Interfaces/ProjectReferenceSummary";

export interface AgentProjectReferences
{
  isEnabled(): boolean;
  list(request: { readonly query?: string; readonly offset?: number; readonly limit?: number }): ProjectReferencePage;
  load(name: string): { readonly summary: ProjectReferenceSummary; readonly image: ProjectReferenceImage } | null;
}
