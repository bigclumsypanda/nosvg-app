import { useCallback, useEffect, useMemo, useState } from "react";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { PersistenceStatus } from "@/Application/Projects/ProjectFiles/Types/PersistenceStatus";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

import type { WorkspaceSelection } from "../../Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { WorkspaceSelectionModel } from "../../Models/Editor/Workspace/WorkspaceSelectionModel";

export type PackWorkspaceState = {
  readonly projectFiles: OpenProjectFileService;
  readonly project: ProjectFile | null;
  readonly revision: number;
  readonly persistenceStatus: PersistenceStatus;
  readonly selection: WorkspaceSelection;
  readonly activePack: Pack | null;
  readonly activeFrame: Frame | null;
  readonly orderedFrames: readonly Frame[];
  readonly selectPack: (packId: PackId) => void;
  readonly selectFrame: (frameId: FrameId | null) => void;
  readonly refresh: () => void;
};

export function usePackWorkspace(projectFiles: OpenProjectFileService): PackWorkspaceState
{
  const [revision, setRevision] = useState(projectFiles.revision);
  const [project, setProject] = useState<ProjectFile | null>(() => projectFiles.current());
  const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>(() => projectFiles.persistenceStatus());

  const [selection, setSelection] = useState<WorkspaceSelection>(() => {
    const current = projectFiles.current();

    return current === null ? { activePackId: null, activeFrameId: null } : WorkspaceSelectionModel.initial(current);
  });

  const refresh = useCallback((): void => {
    const current = projectFiles.current();
    setProject(current);
    setRevision(projectFiles.revision);
    setPersistenceStatus(projectFiles.persistenceStatus());

    if (current !== null) {
      setSelection((previous) => WorkspaceSelectionModel.ensureValid(current, previous));
    } else {
      setSelection({ activePackId: null, activeFrameId: null });
    }
  }, [projectFiles]);

  useEffect(() => projectFiles.subscribe(() => refresh()), [projectFiles, refresh]);

  const selectPack = useCallback((packId: PackId): void => {
    const current = projectFiles.current();

    if (current === null) {
      return;
    }

    setSelection(WorkspaceSelectionModel.forPack(current, packId));
  }, [projectFiles]);

  const selectFrame = useCallback((frameId: FrameId | null): void => {
    const current = projectFiles.current();

    if (current === null) {
      return;
    }

    if (frameId === null) {
      setSelection((previous) => {
        const pack = current.packs.find((candidate) => candidate.id === previous.activePackId) ?? current.packs[0] ?? null;

        if (pack === null) {
          return { activePackId: null, activeFrameId: null };
        }

        return { activePackId: pack.id, activeFrameId: null };
      });

      return;
    }

    setSelection(WorkspaceSelectionModel.forFrame(current, frameId));
  }, [projectFiles]);

  return useMemo(() => {
    const activePack = project?.packs.find((pack) => pack.id === selection.activePackId) ?? project?.packs[0] ?? null;
    const framesById = new Map((project?.frames ?? []).filter((frame) => activePack !== null && frame.packId === activePack.id).map((frame) => [frame.id, frame]));
    const orderedFrames = activePack === null ? [] : activePack.frameOrder.map((idValue) => framesById.get(idValue)).filter((frame): frame is Frame => frame !== undefined);
    const activeFrame = selection.activeFrameId === null ? null : framesById.get(selection.activeFrameId) ?? null;

    return {
      projectFiles,
      project,
      revision,
      persistenceStatus,
      selection,
      activePack,
      activeFrame,
      orderedFrames,
      selectPack,
      selectFrame,
      refresh,
    };
  }, [projectFiles, project, revision, persistenceStatus, selection, selectPack, selectFrame, refresh]);
}
