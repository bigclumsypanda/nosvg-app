import { Check, PanelLeft, PanelRight, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { type ReactElement, useMemo } from "react";
import { useTranslation } from "react-i18next";

import type { DrawingPanelSide } from "@/Application/Preferences/Types/DrawingPanelSide";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { FrameLayerCommands } from "@/Application/Projects/ProjectFiles/Models/FrameLayerCommands";
import { EditPaintOperations } from "@/Domain/Editing/Models/EditPaintOperations";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";

import { DrawingColorPalette } from "../../../Components/Editor/Drawing/DrawingColorPalette";
import { DrawingLayersPanel } from "../../../Components/Editor/Drawing/DrawingLayersPanel";
import { DrawingObjectsPanel } from "../../../Components/Editor/Drawing/DrawingObjectsPanel";
import { DrawingPaintControls } from "../../../Components/Editor/Drawing/DrawingPaintControls";
import { DrawingToolPicker } from "../../../Components/Editor/Drawing/DrawingToolPicker";
import { InspectorSection } from "../../../Components/Editor/InspectorSection";
import type { DrawingModeController } from "../../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import { DrawingLayerList } from "../../../Models/Editor/Drawing/Models/DrawingLayerList";
import { DrawingSelectionToggle } from "../../../Models/Editor/Drawing/Models/DrawingSelectionToggle";
import type { LayerTreeItem } from "../../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import { DrawingActiveToolPanel } from "./DrawingActiveToolPanel";

export type DrawingSidebarProps = {
  readonly projectFiles: OpenProjectFileService;
  readonly frame: Frame | null;
  readonly liveFrameId: FrameId | null;
  readonly drawing: DrawingModeController;
  readonly onChanged: () => void;
};

export function DrawingSidebar({ projectFiles, frame, liveFrameId, drawing, onChanged }: DrawingSidebarProps)
{
  const { t } = useTranslation("editor");
  const session = drawing.session;

  const layers = useMemo<readonly LayerTreeItem[]>(() => {
    const coordinator = projectFiles.coordinator();

    if (frame === null || coordinator === null) {
      return [];
    }

    try {
      return DrawingLayerList.of(new LayerService(coordinator.adapterFor(frame.id).engine).project());
    } catch {
      return [];
    }
  }, [frame, projectFiles]);

  const toggleVisibility = (layerId: string, visible: boolean): void => {
    const coordinator = projectFiles.coordinator();

    if (frame === null || coordinator === null) {
      return;
    }

    try {
      FrameLayerCommands.setVisibility(coordinator, { frameId: frame.id, layerId, visible: !visible, bridgeCommit: frame.id !== liveFrameId });
      onChanged();
    } catch (error) {
      console.warn("[nosvg] drawing layer visibility failed", error);
    }
  };

  const dockButton = (side: DrawingPanelSide): ReactElement => (
    <Button
      aria-label={t(side === "left" ? "drawing.dockLeft" : "drawing.dockRight")}
      aria-pressed={drawing.side === side}
      className="size-6 px-0"
      title={t(side === "left" ? "drawing.dockLeft" : "drawing.dockRight")}
      type="button"
      variant={drawing.side === side ? "secondary" : "ghost"}
      onClick={() => drawing.setSide(side)}
    >
      {side === "left" ? <PanelLeft aria-hidden="true" className="size-3.5" /> : <PanelRight aria-hidden="true" className="size-3.5" />}
    </Button>
  );

  const editsSelection = (drawing.tool === "select" || drawing.tool === "node") && drawing.selection.length > 0 && session !== null;
  const title = drawing.target === null || drawing.target.isNewLayer ? t("drawing.titleIn", { name: frame?.name ?? "" }) : t("drawing.editingTitle", { name: drawing.target.name });

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="drawing-sidebar">
      <header className="flex items-center gap-1 border-b px-2 py-2">
        <h2 className={cn("min-w-0 flex-1 truncate text-xs", SECTION_HEADING_TEXT)} title={title}>{title}</h2>
        {dockButton("left")}
        {dockButton("right")}
        <Button className="h-6 gap-1 px-2 text-xs" title={t("drawing.exit")} type="button" variant="default" onClick={drawing.toggle}>
          <Check aria-hidden="true" className="size-3.5" />
          {t("drawing.done")}
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        <InspectorSection
          title={t("drawing.toolsTitle")}
          actions={
            <>
              <Button aria-label={t("drawing.resetTool")} className="size-6 px-0" title={t("drawing.resetTool")} type="button" variant="ghost" onClick={drawing.resetTool}>
                <RotateCcw aria-hidden="true" className="size-3.5" />
              </Button>
              <Button aria-label={t("drawing.undo")} className="size-6 px-0" disabled={!drawing.canUndo} title={t("drawing.undo")} type="button" variant="ghost" onClick={drawing.undo}>
                <Undo2 aria-hidden="true" className="size-3.5" />
              </Button>
              <Button aria-label={t("drawing.redo")} className="size-6 px-0" disabled={!drawing.canRedo} title={t("drawing.redo")} type="button" variant="ghost" onClick={drawing.redo}>
                <Redo2 aria-hidden="true" className="size-3.5" />
              </Button>
            </>
          }
          density="comfortable"
          testId="drawing-tools"
        >
          <DrawingToolPicker handActive={drawing.handActive} tool={drawing.tool} onHandSelect={drawing.selectHand} onToolChange={drawing.setTool} />
          <DrawingActiveToolPanel drawing={drawing} />
        </InspectorSection>
        <InspectorSection density="comfortable" testId="drawing-colors" title={editsSelection ? t("drawing.paintTitle") : t("drawing.colorTitle")}>
          {editsSelection && session !== null && (
            <DrawingPaintControls
              read={(property) => EditPaintOperations.read(session.root, drawing.selection, property)}
              onPaint={drawing.commands.setPaint}
            />
          )}
          {!editsSelection && <DrawingColorPalette color={drawing.brush.color} onColorChange={(color) => drawing.setBrush({ color })} />}
        </InspectorSection>
        {session !== null && (
          <InspectorSection density="comfortable" description={t("drawing.objectsDescription")} testId="drawing-objects-section" title={t("drawing.objectsTitle")}>
            <DrawingObjectsPanel
              commands={drawing.commands}
              layerKey={EditTree.keyOf(session.root) ?? ""}
              layerName={drawing.target?.name ?? ""}
              objects={session.objects()}
              selection={drawing.selection}
              onSelect={(key, additive) => drawing.select(additive ? DrawingSelectionToggle.toggle(drawing.selection, key) : [key])}
            />
          </InspectorSection>
        )}
        <InspectorSection density="comfortable" description={t("drawing.layersDescription")} testId="drawing-layers-section" title={t("drawing.layersTitle")}>
          <DrawingLayersPanel
            activeLayerId={drawing.target?.layerId ?? null}
            isolation={drawing.isolation}
            layers={layers}
            pendingLabel={drawing.target?.isNewLayer === true ? drawing.target.name : null}
            onIsolationChange={drawing.setIsolation}
            blockedReason={(layerId) => {
              const blocker = drawing.editBlocker(layerId);

              return blocker === null ? null : t(`drawing.editBlocked.${blocker}`);
            }}
            onNewLayer={drawing.startLayer}
            onSwitchLayer={(layerId) => drawing.editLayer(layerId)}
            onToggleVisibility={toggleVisibility}
          />
        </InspectorSection>
      </div>
    </div>
  );
}
