import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

import type { WorkspaceSelection } from "./Interfaces/WorkspaceSelection";

export class WorkspaceSelectionModel
{
  static initial(project: ProjectFile): WorkspaceSelection
  {
    const pack = project.packs[0] ?? null;

    if (pack === null) {
      return { activePackId: null, activeFrameId: null };
    }

    return { activePackId: pack.id, activeFrameId: pack.frameOrder[0] ?? null };
  }

  static forPack(project: ProjectFile, packId: PackId): WorkspaceSelection
  {
    const pack = project.packs.find((candidate) => candidate.id === packId) ?? project.packs[0] ?? null;

    if (pack === null) {
      return { activePackId: null, activeFrameId: null };
    }

    return { activePackId: pack.id, activeFrameId: pack.frameOrder[0] ?? null };
  }

  static forFrame(project: ProjectFile, frameId: FrameId): WorkspaceSelection
  {
    const frame = project.frames.find((candidate) => candidate.id === frameId);

    if (frame === undefined) {
      return WorkspaceSelectionModel.initial(project);
    }

    return { activePackId: frame.packId, activeFrameId: frame.id };
  }

  static ensureValid(project: ProjectFile, selection: WorkspaceSelection): WorkspaceSelection
  {
    const pack = project.packs.find((candidate) => candidate.id === selection.activePackId) ?? project.packs[0] ?? null;

    if (pack === null) {
      return { activePackId: null, activeFrameId: null };
    }

    if (selection.activePackId !== pack.id) {
      return { activePackId: pack.id, activeFrameId: pack.frameOrder[0] ?? null };
    }

    if (selection.activeFrameId !== null && pack.frameOrder.includes(selection.activeFrameId)) {
      return selection;
    }

    return { activePackId: pack.id, activeFrameId: pack.frameOrder[0] ?? null };
  }
}
