import { Brush, Expand, Focus, Hand, LassoSelect, Maximize, MousePointer2, Move, PencilLine, RotateCw, Ruler, Scaling, Shrink, ZoomIn, ZoomOut } from "lucide-react";
import { type ComponentType, memo } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Toggle } from "@/Views/Components/Ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { useFullViewActive } from "@/Views/Hooks/Editor/useFullViewActive";
import { cn } from "@/Views/Lib/Cn/cn";
import type { FullViewController } from "@/Views/Models/Editor/Layout/Interfaces/FullViewController";
import { ShortcutFormatter } from "@/Views/Translations";

import type { CanvasTool } from "../../../Models/Editor/Workspace/Interfaces/CanvasTool";

export type PackCanvasToolbarProps = {
  readonly tool: CanvasTool;
  readonly drawingActive: boolean;
  readonly drawingAvailable: boolean;
  readonly onToggleDrawing: () => void;
  readonly layerEdit: { readonly active: boolean; readonly reason: string | null; readonly onToggle: () => void };
  readonly zoomPercent: number;
  readonly onToolChange: (tool: CanvasTool) => void;
  readonly rulersShown: boolean;
  readonly onRulersShownChange: (shown: boolean) => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onFitPack: () => void;
  readonly canZoomToSelection: boolean;
  readonly onZoomToSelection: () => void;
  readonly fullView?: FullViewController;
};

type ToolEntry = {
  readonly tool: CanvasTool;
  readonly icon: ComponentType<{ readonly "aria-hidden": "true" }>;
  readonly labelKey: string;
  readonly shortcut: string;
};

const TOOL_ENTRIES: readonly ToolEntry[] = [
  { tool: "hand", icon: Hand, labelKey: "workspace.toolHand", shortcut: "H" },
  { tool: "select", icon: MousePointer2, labelKey: "workspace.toolSelect", shortcut: "V" },
  { tool: "outline", icon: LassoSelect, labelKey: "workspace.toolOutline", shortcut: "O" },
  { tool: "move", icon: Move, labelKey: "workspace.toolMove", shortcut: "M" },
  { tool: "scale", icon: Scaling, labelKey: "workspace.toolScale", shortcut: "S" },
  { tool: "rotate", icon: RotateCw, labelKey: "workspace.toolRotate", shortcut: "R" },
];

const CONTROL_CLASS = "h-7 w-7 px-0 pointer-coarse:h-10 pointer-coarse:w-10 text-white/85 hover:bg-white/20 hover:text-white focus-visible:ring-white/70";

const TOOL_ITEM_CLASS = `${CONTROL_CLASS} data-[state=on]:bg-white/25 data-[state=on]:text-white`;

const SURFACE_CLASS = "rounded-lg bg-neutral-600/95 p-1 text-white shadow-lg ring-1 ring-neutral-800 backdrop-blur";

export const PackCanvasToolbar = memo(function PackCanvasToolbar(props: PackCanvasToolbarProps) {
  const {
    tool,
    zoomPercent,
    rulersShown,
    drawingActive,
    drawingAvailable,
    onToggleDrawing,
    layerEdit,
    onToolChange,
    onRulersShownChange,
    onZoomIn,
    onZoomOut,
    onFitPack,
    canZoomToSelection,
    onZoomToSelection,
    fullView,
  } = props;

  const { t } = useTranslation("editor");

  return (
    <div
      className={cn("absolute right-4 z-20 flex items-center gap-0.5", rulersShown ? "top-9" : "top-4", SURFACE_CLASS)}
      data-testid="pack-canvas-toolbar"
    >
      <Toggle
        aria-label={t("drawing.toggle")}
        className={`${TOOL_ITEM_CLASS} min-w-0`}
        data-testid="drawing-mode-toggle"
        disabled={!drawingAvailable && !drawingActive}
        pressed={drawingActive && !layerEdit.active}
        title={drawingAvailable || drawingActive ? t("drawing.toggle") : t("drawing.toggleUnavailable")}
        onPressedChange={onToggleDrawing}
      >
        <Brush aria-hidden="true" />
      </Toggle>
      <Toggle
        aria-label={t("drawing.editLayer")}
        className={`${TOOL_ITEM_CLASS} min-w-0`}
        data-testid="drawing-edit-toggle"
        disabled={layerEdit.reason !== null && !layerEdit.active}
        pressed={layerEdit.active}
        title={layerEdit.reason ?? t("drawing.editLayer")}
        onPressedChange={layerEdit.onToggle}
      >
        <PencilLine aria-hidden="true" />
      </Toggle>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/25" />
      {!drawingActive && (
        <>
          <ToggleGroup
            aria-label={t("workspace.toolsLabel")}
            spacing={2}
            type="single"
            value={tool}
            onValueChange={(value) => {
              if (isCanvasTool(value)) {
                onToolChange(value);
              }
            }}
          >
            {TOOL_ENTRIES.map((entry) => (
              <ToggleGroupItem
                key={entry.tool}
                aria-label={t(entry.labelKey)}
                className={TOOL_ITEM_CLASS}
                title={`${t(entry.labelKey)} (${entry.shortcut})`}
                value={entry.tool}
              >
                <entry.icon aria-hidden="true" />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/25" />
        </>
      )}
      <Toggle
        aria-label={t("workspace.toggleRulers")}
        className={`${TOOL_ITEM_CLASS} min-w-0`}
        pressed={rulersShown}
        title={`${t("workspace.toggleRulers")} (Shift+R)`}
        onPressedChange={onRulersShownChange}
      >
        <Ruler aria-hidden="true" />
      </Toggle>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/25" />
      <Button
        aria-label={t("preview.zoomOut")}
        className={CONTROL_CLASS}
        title={t("preview.zoomOut")}
        type="button"
        variant="ghost"
        onClick={onZoomOut}
      >
        <ZoomOut aria-hidden="true" />
      </Button>
      <Button
        aria-label={t("workspace.fitPack")}
        className={`${CONTROL_CLASS} w-auto min-w-12 px-2 text-xs tabular-nums`}
        title={t("workspace.fitPack")}
        type="button"
        variant="ghost"
        onClick={onFitPack}
      >
        {zoomPercent}%
      </Button>
      <Button
        aria-label={t("preview.zoomIn")}
        className={CONTROL_CLASS}
        title={t("preview.zoomIn")}
        type="button"
        variant="ghost"
        onClick={onZoomIn}
      >
        <ZoomIn aria-hidden="true" />
      </Button>
      <Button
        aria-label={t("workspace.zoomToSelection")}
        className={CONTROL_CLASS}
        data-testid="zoom-to-selection"
        disabled={!canZoomToSelection}
        title={`${t("workspace.zoomToSelection")} (Shift+2)`}
        type="button"
        variant="ghost"
        onClick={onZoomToSelection}
      >
        <Focus aria-hidden="true" />
      </Button>
      <Button
        aria-label={t("workspace.fitPack")}
        className={CONTROL_CLASS}
        title={t("workspace.fitPack")}
        type="button"
        variant="ghost"
        onClick={onFitPack}
      >
        <Maximize aria-hidden="true" />
      </Button>
      {fullView !== undefined && fullView.available && <FullViewToggle fullView={fullView} />}
    </div>
  );
});

function isCanvasTool(value: string): value is CanvasTool
{
  return TOOL_ENTRIES.some((entry) => entry.tool === value);
}

function FullViewToggle({ fullView }: { readonly fullView: FullViewController })
{
  const { t } = useTranslation("editor");
  const active = useFullViewActive(fullView.store);
  const label = active ? t("workspace.exitFullView") : t("workspace.fullView");

  return (
    <>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/25" />
      <Toggle
        aria-label={label}
        className={`${TOOL_ITEM_CLASS} min-w-0`}
        data-testid="full-view-toggle"
        pressed={active}
        title={t("toolbar.titleWithShortcut", { label, shortcut: ShortcutFormatter.label("\\") })}
        onPressedChange={fullView.toggle}
      >
        {active ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
      </Toggle>
    </>
  );
}
