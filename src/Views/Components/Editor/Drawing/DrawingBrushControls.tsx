import { useTranslation } from "react-i18next";

import { DRAWING_DASH_RANGE, DRAWING_OPACITY_RANGE, DRAWING_RADIUS_RANGE, DRAWING_SMOOTHING_RANGE, DRAWING_SOFTNESS_RANGE, DRAWING_WIDTH_RANGE } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import { Switch } from "@/Views/Components/Ui/switch";
import { DRAWING_TOOL_CAPABILITIES } from "@/Views/Models/Editor/Drawing/Config/DrawingToolCatalog";

import { FontPicker } from "../Text/FontPicker";
import { DrawingSliderRow } from "./DrawingSliderRow";

export type DrawingBrushControlsProps = {
  readonly tool: DrawingToolKind;
  readonly brush: DrawingBrush;
  readonly onBrushChange: (patch: Partial<DrawingBrush>) => void;
};

export function DrawingBrushControls({ tool, brush, onBrushChange }: DrawingBrushControlsProps)
{
  const { t } = useTranslation("editor");
  const capabilities = DRAWING_TOOL_CAPABILITIES[tool];
  const percent = (value: number): string => `${Math.round(value * 100)}%`;

  return (
    <div className="flex flex-col gap-2" data-testid="drawing-brush-controls">
      {tool === "text" && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{t("drawing.font")}</span>
          <FontPicker ariaLabel={t("drawing.font")} className="w-36" value={brush.fontId} onChange={(fontId) => onBrushChange({ fontId })} />
        </div>
      )}
      {capabilities.width && (
        <DrawingSliderRow
          label={tool === "text" ? t("drawing.fontSize") : t("drawing.size")}
          maximum={DRAWING_WIDTH_RANGE.maximum}
          minimum={DRAWING_WIDTH_RANGE.minimum}
          step={DRAWING_WIDTH_RANGE.step}
          value={brush.width}
          onChange={(width) => onBrushChange({ width })}
        />
      )}
      {capabilities.opacity && (
        <DrawingSliderRow
          display={percent(brush.opacity)}
          label={t("drawing.opacity")}
          maximum={DRAWING_OPACITY_RANGE.maximum}
          minimum={DRAWING_OPACITY_RANGE.minimum}
          step={DRAWING_OPACITY_RANGE.step}
          value={brush.opacity}
          onChange={(opacity) => onBrushChange({ opacity })}
        />
      )}
      {capabilities.smoothing && (
        <DrawingSliderRow
          display={percent(brush.smoothing)}
          label={t("drawing.smoothing")}
          maximum={DRAWING_SMOOTHING_RANGE.maximum}
          minimum={DRAWING_SMOOTHING_RANGE.minimum}
          step={DRAWING_SMOOTHING_RANGE.step}
          value={brush.smoothing}
          onChange={(smoothing) => onBrushChange({ smoothing })}
        />
      )}
      {capabilities.softness && (
        <DrawingSliderRow
          label={t("drawing.softness")}
          maximum={DRAWING_SOFTNESS_RANGE.maximum}
          minimum={DRAWING_SOFTNESS_RANGE.minimum}
          step={DRAWING_SOFTNESS_RANGE.step}
          value={brush.softness}
          onChange={(softness) => onBrushChange({ softness })}
        />
      )}
      {capabilities.dash && (
        <DrawingSliderRow
          label={t("drawing.dash")}
          maximum={DRAWING_DASH_RANGE.maximum}
          minimum={DRAWING_DASH_RANGE.minimum}
          step={DRAWING_DASH_RANGE.step}
          value={brush.dash}
          onChange={(dash) => onBrushChange({ dash })}
        />
      )}
      {capabilities.radius && (
        <DrawingSliderRow
          label={t("drawing.corners")}
          maximum={DRAWING_RADIUS_RANGE.maximum}
          minimum={DRAWING_RADIUS_RANGE.minimum}
          step={DRAWING_RADIUS_RANGE.step}
          value={brush.radius}
          onChange={(radius) => onBrushChange({ radius })}
        />
      )}
      {(capabilities.fill || capabilities.flatCap) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5">
          {capabilities.fill && (
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Switch checked={brush.filled} onCheckedChange={(filled) => onBrushChange({ filled })} />
              {t("drawing.fillShape")}
            </label>
          )}
          {capabilities.flatCap && (
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Switch checked={brush.cap === "butt"} onCheckedChange={(flat) => onBrushChange({ cap: flat ? "butt" : "round" })} />
              {t("drawing.flatCap")}
            </label>
          )}
        </div>
      )}
    </div>
  );
}
