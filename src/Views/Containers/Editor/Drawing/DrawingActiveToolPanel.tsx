import { useTranslation } from "react-i18next";

import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import { Switch } from "@/Views/Components/Ui/switch";

import { DrawingBrushControls } from "../../../Components/Editor/Drawing/DrawingBrushControls";
import { DrawingNodeActions } from "../../../Components/Editor/Drawing/DrawingNodeActions";
import { DrawingSelectionActions } from "../../../Components/Editor/Drawing/DrawingSelectionActions";
import { DrawingStrokePreview } from "../../../Components/Editor/Drawing/DrawingStrokePreview";
import { DrawingToolOptionsPanel } from "../../../Components/Editor/Drawing/DrawingToolOptionsPanel";
import { DRAWING_TOOL_HINTS } from "../../../Models/Editor/Drawing/Config/DrawingToolHints";
import type { DrawingModeController } from "../../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import { DrawingNodeTargets } from "../../../Models/Editor/Drawing/Models/DrawingNodeTargets";

const BRUSH_TOOLS: ReadonlySet<DrawingToolKind> = new Set<DrawingToolKind>(["pen", "brush", "marker", "airbrush", "line", "rect", "ellipse", "text"]);

export type DrawingActiveToolPanelProps = {
  readonly drawing: DrawingModeController;
};

export function DrawingActiveToolPanel({ drawing }: DrawingActiveToolPanelProps)
{
  const { t } = useTranslation("editor");

  if (drawing.tool === "select") {
    return (
      <>
        {drawing.selection.length === 0 && <p className="text-[11px] text-muted-foreground">{t("drawing.selectHint")}</p>}
        {drawing.selection.length > 0 && <DrawingSelectionActions commands={drawing.commands} count={drawing.selection.length} />}
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Switch checked={drawing.options.snap} onCheckedChange={(snap) => drawing.setOptions({ snap })} />
          {t("drawing.snapGuides")}
        </label>
      </>
    );
  }

  if (drawing.tool === "node") {
    const target = drawing.session === null ? null : DrawingNodeTargets.of(drawing.session, drawing.selection);

    return <DrawingNodeActions count={drawing.nodeSelection.length} nodeType={DrawingNodeTargets.sharedType(target, drawing.nodeSelection)} nodes={drawing.nodes} />;
  }

  if (drawing.tool === "dropper" || drawing.tool === "fill") {
    return <p className="text-[11px] text-muted-foreground">{t(drawing.tool === "dropper" ? "drawing.dropperHint" : "drawing.fillHint")}</p>;
  }

  const hint = DRAWING_TOOL_HINTS[drawing.tool];

  return (
    <>
      {hint !== undefined && <p className="text-[11px] text-muted-foreground">{t(`drawing.${hint}`)}</p>}
      <DrawingToolOptionsPanel options={drawing.options} tool={drawing.tool} onOptionsChange={drawing.setOptions} />
      {BRUSH_TOOLS.has(drawing.tool) && <DrawingStrokePreview brush={drawing.brush} tool={drawing.tool} />}
      <DrawingBrushControls brush={drawing.brush} tool={drawing.tool} onBrushChange={drawing.setBrush} />
    </>
  );
}
