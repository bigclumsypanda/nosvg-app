import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { ProjectFileIndexPayload } from "@/Application/Projects/ProjectFiles/Models/ProjectFileIndexPayload";

export class ProjectFileRecents
{
  static follow(projectFiles: OpenProjectFileService, sink: DocumentIndexSink): () => void
  {
    let indexedPath: string | null = null;

    return projectFiles.subscribe((event) => {
      if (event.type !== "project-persisted" || event.path === null || event.path === indexedPath) {
        return;
      }

      const project = projectFiles.current();
      const firstFrame = project?.frames[0];

      if (project === null || firstFrame === undefined) {
        return;
      }

      indexedPath = event.path;

      void sink.onSaved?.(ProjectFileIndexPayload.rowId(project), event.path, ProjectFileIndexPayload.savedManifest(project, firstFrame.id))?.catch((error: unknown) => {
        console.warn("[nosvg] project index update failed:", error instanceof Error ? error.message : String(error));
      });
    });
  }
}
