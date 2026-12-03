import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export type ScopedRunContextInput = {
  readonly project: ProjectFile;
  readonly packId: string;
  readonly coordinator: () => ProjectTransactionCoordinator | null;
};
