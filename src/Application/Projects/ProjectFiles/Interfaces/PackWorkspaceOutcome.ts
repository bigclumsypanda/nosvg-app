import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { PackId } from "@/Domain/Project/Types/PackId";

export type PackWorkspaceOutcome = {
  readonly project: ProjectFile;
  readonly packId: PackId | null;
};
