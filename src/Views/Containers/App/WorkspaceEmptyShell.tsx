import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { Button } from "@/Views/Components/Ui/button";
import { PackCanvas } from "@/Views/Containers/Editor/Workspace/PackCanvas";
import { WorkspaceSidebar } from "@/Views/Containers/Editor/Workspace/WorkspaceSidebar";
import type { PackWorkspaceState } from "@/Views/Hooks/Editor/usePackWorkspace";
import type { PendingTransition } from "@/Views/Layouts/Shell/Interfaces/PendingTransition";
import { WindowTitleBar } from "@/Views/Layouts/WindowTitleBar";
import type { AgentCanvasCueBus } from "@/Views/Models/Editor/AgentFollow/Models/AgentCanvasCueBus";
import type { DrawingModeController } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { EditorWorkspaceSlot } from "@/Views/Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";

import { AppShellCloseDialog } from "./AppShellCloseDialog";
import { AppUpdateIndicator } from "./AppUpdateIndicator";
import { WorkspaceRail } from "./WorkspaceRail";

export type WorkspaceEmptyShellProps = {
  readonly bridge: NativeBridge;
  readonly platform: string;
  readonly workspace: PackWorkspaceState;
  readonly agentCues: AgentCanvasCueBus;
  readonly canSave: boolean;
  readonly pendingTransition: PendingTransition | null;
  readonly inspector: ReactNode;
  readonly workspaceTabs: EditorWorkspaceSlot;
  readonly drawing: DrawingModeController;
  readonly onFrameCreated: (frameId: FrameId) => void;
  readonly onHome: () => void;
  readonly onProject: () => void;
  readonly onSelectPack: (packId: PackId) => void;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectionChange: (ids: readonly string[]) => void;
  readonly onSave: () => void;
  readonly onCancelTransition: () => void;
  readonly onDiscardTransition: () => void;
  readonly onSaveTransition: () => void;
};

export function WorkspaceEmptyShell({
  bridge,
  platform,
  workspace,
  agentCues,
  canSave,
  pendingTransition,
  inspector,
  workspaceTabs,
  drawing,
  onFrameCreated,
  onHome,
  onProject,
  onSelectPack,
  onSelectFrame,
  onSelectionChange,
  onSave,
  onCancelTransition,
  onDiscardTransition,
  onSaveTransition,
}: WorkspaceEmptyShellProps)
{
  const { t } = useTranslation("editor");
  const project = workspace.project;

  if (project === null) {
    return null;
  }

  const coordinator = workspace.projectFiles.coordinator();

  const undo = (): void => {
    try {
      coordinator?.undo();
    } catch {
    }
  };

  const redo = (): void => {
    try {
      coordinator?.redo();
    } catch {
    }
  };

  return (
    <div className="flex h-dvh min-h-0 flex-col" data-testid="editor-shell">
      <WindowTitleBar bridge={bridge} contentClassName="gap-1 px-4" platform={platform} testId="editor-toolbar">
        <Button className="h-7 px-2 text-xs" type="button" variant="ghost" onClick={onHome}>
          {t("toolbar.home")}
        </Button>
        <Button className="h-7 px-2 text-xs" type="button" variant="ghost" onClick={onProject}>
          {t("toolbar.project")}
        </Button>
        <Button className="h-7 px-2 text-xs" type="button" variant="ghost" disabled={coordinator?.canUndo !== true} onClick={undo}>
          {t("toolbar.undo")}
        </Button>
        <Button className="h-7 px-2 text-xs" type="button" variant="ghost" disabled={coordinator?.canRedo !== true} onClick={redo}>
          {t("toolbar.redo")}
        </Button>
        <span className="flex-1" />
        <AppUpdateIndicator browser={bridge} />
        <span
          aria-live="polite"
          className="flex shrink-0 items-center gap-1 px-2 text-xs text-muted-foreground"
          data-save-state={workspace.persistenceStatus}
        >
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {t(`persistence.${workspace.persistenceStatus}`)}
        </span>
        <Button className="h-7 px-2 text-xs" type="button" variant="default" disabled={!canSave} onClick={onSave}>
          {t("toolbar.save")}
        </Button>
      </WindowTitleBar>
      <WorkspaceRail className="min-h-0 min-w-0 flex-1" workspace={workspaceTabs}>
        <div className="w-64 shrink-0 overflow-auto border-r">
          <WorkspaceSidebar
            project={project}
            projectFiles={workspace.projectFiles}
            selection={workspace.selection}
            liveFrameId={null}
            selectedLayerIds={[]}
            onChanged={workspace.refresh}
            onFrameCreated={onFrameCreated}
            onSelectFrame={onSelectFrame}
            onSelectPack={onSelectPack}
            onSelectionChange={onSelectionChange}
          />
        </div>
        <div className="relative min-w-0 flex-1 overflow-auto">
          <PackCanvas
            drawing={drawing}
            agentCues={agentCues}
            project={project}
            projectFiles={workspace.projectFiles}
            selection={workspace.selection}
            onSelectFrame={onSelectFrame}
          />
        </div>
        <div className="w-72 shrink-0 overflow-auto border-l">
          {inspector}
        </div>
      </WorkspaceRail>
      {pendingTransition !== null && (
        <AppShellCloseDialog
          onCancel={onCancelTransition}
          onDiscard={onDiscardTransition}
          onSave={onSaveTransition}
        />
      )}
    </div>
  );
}
