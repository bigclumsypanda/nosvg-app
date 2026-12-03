import type { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import type { DocumentWorkflowService } from "@/Application/Documents/Interfaces/DocumentWorkflowService";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { ProjectSaveClock } from "@/Application/Projects/ProjectFiles/Models/ProjectSaveClock";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectOpeningWatch } from "../Models/ProjectOpeningWatch";
import type { HomeDocument } from "./HomeDocument";
import type { HomeIndexService } from "./HomeIndexService";
import type { HomeProjectPreviewService } from "./HomeProjectPreviewService";

export interface HomeService
{
  readonly index: HomeIndexService;
  readonly projectFiles: OpenProjectFileService;
  readonly previews: HomeProjectPreviewService;
  readonly workflows: DocumentWorkflowService;
  readonly opening: ProjectOpeningWatch;
  readonly saves: ProjectSaveClock;
  readonly recovery?: RecoveryService;
  readonly agentLibrary: AgentLibraryStore;
  revealDocument(document: HomeDocument): Promise<void>;
  locateDocument(document: HomeDocument): Promise<{ readonly project: ProjectFile; readonly path: string } | null>;
  removeFromRecents(documentId: string): Promise<void>;
  adoptRecoveredProjects(): Promise<number>;
  openProjectFile(path: string): Promise<{ readonly project: ProjectFile; readonly path: string }>;
  createProjectFile(name: string): Promise<{ readonly project: ProjectFile; readonly path: null }>;
  pickAndOpenProjectFile(): Promise<{ readonly project: ProjectFile; readonly path: string } | null>;
  pickAndOpenDocument(): Promise<EditorSession | null>;
  dispose(): void;
}
