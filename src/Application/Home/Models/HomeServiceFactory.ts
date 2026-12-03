import { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { LegacyAgentResourceAdoption } from "@/Application/AgentLibrary/Models/LegacyAgentResourceAdoption";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { LayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";
import { DocumentWorkflowServiceFactory } from "@/Application/Documents/Workflow/DocumentWorkflowServiceFactory";
import { SecurityError } from "@/Application/Errors/SecurityError";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { ProjectSaveClock } from "@/Application/Projects/ProjectFiles/Models/ProjectSaveClock";
import { ProjectRecoveryAdoption } from "@/Application/Projects/Recovery/Models/ProjectRecoveryAdoption";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { HomeDocument } from "../Interfaces/HomeDocument";
import type { HomeService } from "../Interfaces/HomeService";
import { HomeIndexServiceFactory } from "./HomeIndexServiceFactory";
import { HomeProjectPreviewServiceFactory } from "./HomeProjectPreviewServiceFactory";
import { ProjectFileRecents } from "./ProjectFileRecents";
import { ProjectOpeningWatch } from "./ProjectOpeningWatch";

export class HomeServiceFactory
{
  static create(bridge: NativeBridge, persistence: DatabaseService, recovery?: RecoveryService, layeredEncoders?: Partial<Record<LayeredExportFormat, LayeredExportEncoder>>): HomeService
  {
    const index = HomeIndexServiceFactory.create(persistence, {
      probeDocument: async (path) => {
        if (bridge.registerKnownDocument === undefined) {
          return true;
        }

        try {
          await bridge.registerKnownDocument(path);

          return true;
        } catch (error) {
          return !(error instanceof SecurityError && error.code === "path.outside_scope");
        }
      },
    });

    const agentLibrary = new AgentLibraryStore(persistence.agentLibrary);
    const projectFiles = ProjectFileServiceFactory.create(bridge, bridge, undefined, new LegacyAgentResourceAdoption(agentLibrary));
    const previews = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);

    const workflows = DocumentWorkflowServiceFactory.create({
      bridge,
      persistence,
      projectFiles,
      ingest: SvgIngestServiceFactory.create(bridge),
      indexSink: index.documentIndexSink,
      ...(recovery === undefined ? {} : { recovery }),
      ...(layeredEncoders === undefined ? {} : { layeredEncoders }),
    });

    async function revealDocument(document: HomeDocument): Promise<void>
    {
      await workflows.revealDocument(document.filePath);
    }

    async function locateDocument(document: HomeDocument): Promise<{ readonly project: ProjectFile; readonly path: string } | null>
    {
      const picked = await bridge.pickOpenDocument();

      if (picked === null) {
        return null;
      }

      const opened = await bridge.openProjectFile(picked.path);

      if (opened.project.id !== document.id) {
        throw new Error("The located file is a different NoSVG project.");
      }

      await persistence.documents.relinkPath(document.id, opened.path, document.fileName, new Date().toISOString());
      await persistence.recents.recordOpen(document.id, new Date().toISOString());

      return opened;
    }

    const stopRecents = ProjectFileRecents.follow(projectFiles, index.documentIndexSink);
    let adoption: Promise<number> | null = null;

    async function adoptRecoveredProjects(): Promise<number>
    {
      const recovery = projectFiles.projectRecovery();

      if (recovery === null) {
        return 0;
      }

      const adopted = await ProjectRecoveryAdoption.adoptAll({
        recovery,
        files: bridge,
        index: index.documentIndexSink,
        filed: async (projectId) => {
          const row = await persistence.documents.get(projectId);

          if (row === null) {
            return null;
          }

          return bridge.grantAssistantProjectPath(row.filePath, "open").then(() => row.filePath, () => null);
        },
        forget: (projectId) => index.removeFromRecents(projectId),
        openProjectId: projectFiles.current()?.id ?? null,
      });

      if (adopted.length > 0) {
        await index.refresh();
      }

      return adopted.length;
    }

    const opening = new ProjectOpeningWatch();
    const saves = new ProjectSaveClock(projectFiles);

    return {
      index,
      projectFiles,
      opening,
      saves,
      previews,
      workflows,
      ...(recovery === undefined ? {} : { recovery }),
      agentLibrary,
      revealDocument,
      locateDocument,
      removeFromRecents: (documentId) => index.removeFromRecents(documentId),
      adoptRecoveredProjects()
      {
        // One run at a time: two runs over the same snapshots would file each project twice.
        adoption ??= adoptRecoveredProjects().finally(() => {
          adoption = null;
        });

        return adoption;
      },
      async openProjectFile(path)
      {
        const project = await opening.track(() => projectFiles.openProject(path));

        return { path, project };
      },
      createProjectFile(name)
      {
        return opening.track(() => Promise.resolve({ path: null, project: projectFiles.createProject(name.trim()) }));
      },
      async pickAndOpenProjectFile()
      {
        const picked = await bridge.pickOpenProjectFile();

        if (picked === null) {
          return null;
        }

        const project = await opening.track(() => projectFiles.openProject(picked.path));

        return { path: picked.path, project };
      },
      pickAndOpenDocument()
      {
        return workflows.pickAndOpenDocument();
      },
      dispose()
      {
        stopRecents();
        previews.dispose();
        index.dispose();
      },
    };
  }
}
