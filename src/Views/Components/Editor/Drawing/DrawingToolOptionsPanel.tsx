import { useTranslation } from "react-i18next";

import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import type { EraserMode } from "@/Domain/Editing/Types/EraserMode";
import { Switch } from "@/Views/Components/Ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { DRAWING_SPIRAL_TURN_RANGE, DRAWING_STAR_CORNER_RANGE, DRAWING_STAR_RATIO_RANGE } from "@/Views/Models/Editor/Drawing/Config/DrawingToolOptionsConfig";
import type { DrawingToolOptions } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingToolOptions";

import { DrawingSliderRow } from "./DrawingSliderRow";

export type DrawingToolOptionsPanelProps = {
  readonly tool: DrawingToolKind;
  readonly options: DrawingToolOptions;
  readonly onOptionsChange: (patch: Partial<DrawingToolOptions>) => void;
};

const ERASER_MODES: readonly EraserMode[] = ["cut", "delete"];

export function DrawingToolOptionsPanel({ tool, options, onOptionsChange }: DrawingToolOptionsPanelProps)
{
  const { t } = useTranslation("editor");

  switch (tool) {
    case "star":
      return (
        <div className="flex flex-col gap-2" data-testid="drawing-tool-options">
          <DrawingSliderRow
            label={t("drawing.corners")}
            maximum={DRAWING_STAR_CORNER_RANGE.maximum}
            minimum={DRAWING_STAR_CORNER_RANGE.minimum}
            step={DRAWING_STAR_CORNER_RANGE.step}
            value={options.starCorners}
            onChange={(starCorners) => onOptionsChange({ starCorners })}
          />
          <DrawingSliderRow
            display={`${Math.round(options.starRatio * 100)}%`}
            label={t("drawing.starRatio")}
            maximum={DRAWING_STAR_RATIO_RANGE.maximum}
            minimum={DRAWING_STAR_RATIO_RANGE.minimum}
            step={DRAWING_STAR_RATIO_RANGE.step}
            value={options.starRatio}
            onChange={(starRatio) => onOptionsChange({ starRatio })}
          />
        </div>
      );

    case "spiral":
      return (
        <DrawingSliderRow
          display={String(options.spiralTurns)}
          label={t("drawing.spiralTurns")}
          maximum={DRAWING_SPIRAL_TURN_RANGE.maximum}
          minimum={DRAWING_SPIRAL_TURN_RANGE.minimum}
          step={DRAWING_SPIRAL_TURN_RANGE.step}
          value={options.spiralTurns}
          onChange={(spiralTurns) => onOptionsChange({ spiralTurns })}
        />
      );

    case "eraser":
      return (
        <ToggleGroup
          aria-label={t("drawing.eraserModeLabel")}
          className="grid w-full grid-cols-2"
          size="sm"
          type="single"
          value={options.eraserMode}
          variant="outline"
          onValueChange={(value) => {
            const mode = ERASER_MODES.find((candidate) => candidate === value);

            if (mode !== undefined) {
              onOptionsChange({ eraserMode: mode });
            }
          }}
        >
          {ERASER_MODES.map((mode) => (
            <ToggleGroupItem key={mode} className="h-7 text-[11px]" value={mode}>
              {t(`drawing.eraserMode.${mode}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      );

    case "bezier":
      return (
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Switch checked={options.bezierPolyline} onCheckedChange={(bezierPolyline) => onOptionsChange({ bezierPolyline })} />
          {t("drawing.polyline")}
        </label>
      );

    default:
      return null;
  }
}
