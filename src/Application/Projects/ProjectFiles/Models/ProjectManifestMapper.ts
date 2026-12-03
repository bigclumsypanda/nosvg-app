import { PROJECT_FORMAT_ID, PROJECT_FORMAT_VERSION, PROJECT_FORMAT_VERSION_WITHOUT_FILES } from "@/Domain/Project/Config/ProjectFormat";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectManifest } from "@/Domain/Project/Interfaces/ProjectManifest";

// Write the lowest format version that holds the project (3 only once it has files) so older builds still open it.
export class ProjectManifestMapper
{
  static toManifest(project: ProjectFile): ProjectManifest
  {
    return {
      format: { id: PROJECT_FORMAT_ID, version: project.files.length > 0 ? PROJECT_FORMAT_VERSION : PROJECT_FORMAT_VERSION_WITHOUT_FILES },
      project: {
        id: project.id,
        name: project.name,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
      packs: project.packs.map((pack) => ({
        id: pack.id,
        name: pack.name,
        frameOrder: [...pack.frameOrder],
        settings: { ...pack.settings },
      })),
      frames: project.frames.map((frame) => ({
        id: frame.id,
        packId: frame.packId,
        name: frame.name,
        rect: { ...frame.rect },
        background: { ...frame.background },
        settings: { ...frame.settings },
      })),
      sortingLayers: project.sortingLayers.map((layer) => ({ id: layer.id, name: layer.name })),
      projectSettings: { ...project.projectSettings },
    };
  }
}
