import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { PersistenceStatus } from "../Types/PersistenceStatus";
import type { ProjectSaveAsOptions } from "./ProjectSaveAsOptions";

export interface ProjectFileService
{
  createProject(name?: string): ProjectFile;
  stageProject(project: ProjectFile): ProjectFile;
  restoreRecovery(project: ProjectFile, canonicalPath: string | null, persistedRevision: number): ProjectFile;
  openProject(path: string): Promise<ProjectFile>;
  saveProject(): Promise<{ readonly path: string; readonly revision: number }>;
  saveProjectAs(options?: ProjectSaveAsOptions): Promise<{ readonly path: string; readonly revision: number; readonly branchedFrom?: ProjectId } | null>;
  readonly revision: number;
  readonly persistedRevision: number;
  persistenceStatus(): PersistenceStatus;
  lastSaveError(): string | null;
  flushAutosave(): Promise<void>;
  hasExternalConflict(): boolean;
  resolveExternalConflict(): void;
  subscribe(listener: import("./ProjectRevisionListener").ProjectRevisionListener): () => void;
}
