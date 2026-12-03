import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { ProjectFileIndexPayload } from "@/Application/Projects/ProjectFiles/Models/ProjectFileIndexPayload";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectRecoveryAdoptionInput } from "../Interfaces/ProjectRecoveryAdoptionInput";
import type { ProjectRecoveryMeta } from "../Interfaces/ProjectRecoveryMeta";
import { RecoveryCopyId } from "./RecoveryCopyId";

// Recents learn a project before its file is written and the snapshot is deleted last, so a cut-short run never files twice.
export class ProjectRecoveryAdoption
{
  static async adoptAll(input: ProjectRecoveryAdoptionInput): Promise<readonly string[]>
  {
    const { offers } = await input.recovery.scan();
    const adopted: string[] = [];

    for (const { meta } of offers) {
      if (meta.projectId === input.openProjectId) {
        continue;
      }

      try {
        adopted.push(await ProjectRecoveryAdoption.adopt(meta, input));
      } catch (error) {
        StructuredLoggerFactory.applicationLogger.error("project.recovery.adopt-failed", error, { projectId: meta.projectId });
      }
    }

    return adopted;
  }

  private static async adopt(meta: ProjectRecoveryMeta, input: ProjectRecoveryAdoptionInput): Promise<string>
  {
    const { recovery, files, index, filed, forget } = input;
    const opened = await recovery.open(meta.projectId);
    const project: ProjectFile = opened.meta.canonicalPath === null ? opened.project : { ...opened.project, id: await RecoveryCopyId.of(opened.meta) };
    const earlier = await filed(project.id);

    if (earlier !== null) {
      await recovery.discard(meta.projectId);

      return earlier;
    }

    const path = await files.reserveLibraryProjectPath(project.name);
    const firstFrame = project.frames[0];

    if (firstFrame !== undefined) {
      await index.onSaved?.(ProjectFileIndexPayload.rowId(project), path, ProjectFileIndexPayload.savedManifest(project, firstFrame.id));
    }

    try {
      await files.saveProjectFile({ path, project, revision: opened.meta.revision, expectedFingerprint: null, sourcePath: opened.meta.canonicalPath });
    } catch (error) {
      await forget(project.id).catch(() => undefined);
      throw error;
    }

    await recovery.discard(meta.projectId);

    return path;
  }
}
