import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export class ProjectFileIndexPayload
{
  static rowId(project: ProjectFile): DocumentId
  {
    return project.id as unknown as DocumentId;
  }

  static savedManifest(project: ProjectFile, frameId: FrameId): NoSvgManifest
  {
    const frame = project.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId}'`);
    }

    return {
      ...frame.content.manifest,
      document: { ...frame.content.manifest.document, uuid: project.id, name: project.name },
    };
  }

  static openedDocument(path: string, project: ProjectFile, frameId: FrameId): OpenedNoSvgDocument
  {
    const frame = project.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      throw new Error(`unknown frame '${frameId}'`);
    }

    return {
      path,
      mode: "read_write",
      document: {
        version: 1,
        manifest: ProjectFileIndexPayload.savedManifest(project, frameId),
        artwork: frame.content.artwork,
        preview: frame.content.preview,
        references: frame.content.references,
        warnings: [],
      },
      fingerprint: {
        path,
        modifiedAt: new Date().toISOString(),
        sizeBytes: 0,
        sha256: "unsaved",
      },
    };
  }
}
