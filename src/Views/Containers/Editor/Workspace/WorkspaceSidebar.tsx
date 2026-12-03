import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { PackWorkspaceService } from "@/Application/Projects/ProjectFiles/Models/PackWorkspaceService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { Separator } from "@/Views/Components/Ui/separator";
import { useWorkspaceActionFailure } from "@/Views/Hooks/Editor/useWorkspaceActionFailure";

import { PackSection } from "../../../Components/Editor/Workspace/PackSection";
import type { LayerEditingMenu } from "../../../Models/Editor/Layers/Interfaces/LayerEditingMenu";
import type { WorkspaceSelection } from "../../../Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { PackLayersTree } from "../Layers/PackLayersTree";

export type WorkspaceSidebarProps = {
  readonly projectFiles: OpenProjectFileService;
  readonly project: ProjectFile;
  readonly selection: WorkspaceSelection;
  readonly liveFrameId: FrameId | null;
  readonly selectedLayerIds: readonly string[];
  readonly onSelectPack: (packId: PackId) => void;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectionChange: (ids: readonly string[]) => void;
  readonly onExportSelection?: (ids: readonly string[]) => void | Promise<void>;
  readonly layerEditing?: LayerEditingMenu;
  readonly onImportSvg?: (frameId: FrameId) => void;
  readonly onPasteImage?: (frameId: FrameId) => void;
  readonly onChanged: () => void;
  readonly onFrameCreated?: (frameId: FrameId) => void;
  readonly onFocusFrame?: (frameId: FrameId) => void;
  readonly onPackDeleted?: (info: {
    readonly projectId: string;
    readonly packId: string;
    readonly packName: string;
  }) => void;
};

export function WorkspaceSidebar({
  projectFiles,
  project,
  selection,
  liveFrameId,
  selectedLayerIds,
  onSelectPack,
  onSelectFrame,
  onSelectionChange,
  onExportSelection,
  layerEditing,
  onImportSvg,
  onPasteImage,
  onChanged,
  onFrameCreated,
  onFocusFrame,
  onPackDeleted,
}: WorkspaceSidebarProps)
{
  const { failure, run: runAction } = useWorkspaceActionFailure();

  const run = (summary: () => void): void => {
    runAction(() => {
      summary();
      onChanged();
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-2" data-testid="workspace-sidebar">
      <PackSection
        activePackId={selection.activePackId}
        failure={failure}
        packs={project.packs}
        onAdd={(name) =>
          run(() => {
            const coordinator = projectFiles.coordinator();

            if (coordinator === null) {
              throw new Error("no open project");
            }

            const outcome = PackWorkspaceService.createPack(coordinator, name);

            if (outcome.packId !== null) {
              onSelectPack(outcome.packId);
            }
          })}
        onDelete={(packId) =>
          run(() => {
            const coordinator = projectFiles.coordinator();

            if (coordinator === null) {
              throw new Error("no open project");
            }

            const condemned = project.packs.find((candidate) => candidate.id === packId);
            const outcome = PackWorkspaceService.deletePack(coordinator, packId);

            if (condemned !== undefined) {
              onPackDeleted?.({ projectId: project.id, packId, packName: condemned.name });
            }

            if (outcome.packId !== null) {
              onSelectPack(outcome.packId);
            }
          })}
        onDuplicate={(packId) =>
          run(() => {
            const coordinator = projectFiles.coordinator();

            if (coordinator === null) {
              throw new Error("no open project");
            }

            const outcome = PackWorkspaceService.duplicatePack(coordinator, packId);

            if (outcome.packId !== null) {
              onSelectPack(outcome.packId);
            }
          })}
        onRename={(packId, name) =>
          run(() => {
            const coordinator = projectFiles.coordinator();

            if (coordinator === null) {
              throw new Error("no open project");
            }

            PackWorkspaceService.renamePack(coordinator, packId, name);
          })}
        onSelect={onSelectPack}
      />
      <Separator className="shrink-0" />
      <div className="min-h-0 flex-1">
        <PackLayersTree
          activeFrameId={selection.activeFrameId}
          activePackId={selection.activePackId}
          liveFrameId={liveFrameId}
          project={project}
          projectFiles={projectFiles}
          selectedIds={selectedLayerIds}
          onChanged={onChanged}
          onExportSelection={onExportSelection}
          {...(layerEditing === undefined ? {} : { layerEditing })}
          onImportSvg={onImportSvg}
          onPasteImage={onPasteImage}
          onFrameCreated={onFrameCreated}
          onFocusFrame={onFocusFrame}
          onSelectFrame={onSelectFrame}
          onSelectionChange={onSelectionChange}
        />
      </div>
    </div>
  );
}
