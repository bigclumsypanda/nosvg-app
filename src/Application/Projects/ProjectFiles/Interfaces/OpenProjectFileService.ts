import type { ProjectRecoveryService } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectTransactionCoordinator } from "../Models/ProjectTransactionCoordinator";
import type { ProjectFileService } from "./ProjectFileService";

export type OpenProjectFileService = ProjectFileService & {
  coordinator(): ProjectTransactionCoordinator | null;
  canonicalPath(): string | null;
  current(): ProjectFile | null;
  projectRecovery(): ProjectRecoveryService | null;
};
