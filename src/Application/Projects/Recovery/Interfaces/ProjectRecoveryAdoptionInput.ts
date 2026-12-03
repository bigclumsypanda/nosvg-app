import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { ProjectRecoveryService } from "./ProjectRecoveryService";

export interface ProjectRecoveryAdoptionInput
{
  readonly recovery: ProjectRecoveryService;
  readonly files: Pick<ProjectFilePort, "reserveLibraryProjectPath" | "saveProjectFile">;
  readonly index: DocumentIndexSink;
  readonly filed: (projectId: ProjectId) => Promise<string | null>;
  readonly forget: (projectId: ProjectId) => Promise<void>;
  readonly openProjectId: ProjectId | null;
}
