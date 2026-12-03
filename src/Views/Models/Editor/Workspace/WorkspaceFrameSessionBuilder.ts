import { DocumentPathService } from "@/Application/Documents/Workflow/DocumentPathService";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { ProjectFrameSessionFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFrameSessionFactory";

import type { WorkspaceFrameSessionInput } from "./Interfaces/WorkspaceFrameSessionInput";

// metadata.project is immutable: a branch must rebuild the session or it silently keeps the old project's instructions.
export class WorkspaceFrameSessionBuilder
{
  static create(input: WorkspaceFrameSessionInput): EditorSession
  {
    const { homeService, bridge, frameId } = input;
    const path = homeService.projectFiles.canonicalPath();
    const name = homeService.projectFiles.current()?.name ?? "";

    return ProjectFrameSessionFactory.create({
      service: homeService.projectFiles,
      port: bridge,
      frameId,
      path,
      navigation: path === null ? [] : DocumentPathService.buildNavigation(frameId, path, name),
      indexSink: homeService.index.documentIndexSink,
      ...(homeService.recovery === undefined ? {} : { recovery: homeService.recovery }),
      ...(input.inheritProjectDirty === true ? { inheritProjectDirty: true } : {}),
    });
  }
}
