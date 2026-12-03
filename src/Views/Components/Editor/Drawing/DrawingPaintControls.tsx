import { Ban } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { DRAWING_DEFAULT_COLOR } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import type { PaintProperty } from "@/Domain/Editing/Types/PaintProperty";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import { Button } from "@/Views/Components/Ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { DrawingPaintSwatch } from "@/Views/Models/Editor/Drawing/Models/DrawingPaintSwatch";

import { DrawingColorPalette } from "./DrawingColorPalette";
import { DrawingSliderRow } from "./DrawingSliderRow";

export type DrawingPaintControlsProps = {
  readonly read: (property: PaintProperty) => string | undefined;
  readonly onPaint: (property: PaintProperty, value: string | null) => void;
};

type PaintTarget = "fill" | "stroke";

const TARGETS: readonly PaintTarget[] = ["fill", "stroke"];

export function DrawingPaintControls({ read, onPaint }: DrawingPaintControlsProps)
{
  const { t } = useTranslation("editor");
  const [target, setTarget] = useState<PaintTarget>("fill");
  const current = read(target);
  const solid = current !== undefined && current !== "none" && !current.startsWith("url(") ? current : DRAWING_DEFAULT_COLOR;

  return (
    <div className="flex flex-col gap-2" data-testid="drawing-paint-controls">
      <div className="flex items-center gap-1.5">
        <ToggleGroup
          aria-label={t("drawing.paintTarget")}
          className="grid flex-1 grid-cols-2"
          size="sm"
          type="single"
          value={target}
          variant="outline"
          onValueChange={(value) => {
            const next = TARGETS.find((candidate) => candidate === value);

            if (next !== undefined) {
              setTarget(next);
            }
          }}
        >
          {TARGETS.map((entry) => (
            <ToggleGroupItem key={entry} className="h-7 gap-1.5 text-[11px]" value={entry}>
              <span aria-hidden="true" className="size-3 rounded-sm border border-black/15" style={{ background: DrawingPaintSwatch.background(read(entry)) }} />
              {t(`drawing.paint.${entry}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button aria-label={t("drawing.paintNone")} className="size-7 px-0" title={t("drawing.paintNone")} type="button" variant="outline" onClick={() => onPaint(target, "none")}>
          <Ban aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
      <DrawingColorPalette color={solid} onColorChange={(color) => onPaint(target, color)} />
      <DrawingSliderRow
        display={GeometryNumber.format(GeometryNumber.read(read("stroke-width"), 1), 1)}
        label={t("drawing.strokeWidth")}
        maximum={48}
        minimum={0}
        step={0.5}
        value={GeometryNumber.read(read("stroke-width"), 1)}
        onChange={(width) => onPaint("stroke-width", GeometryNumber.format(width, 2))}
      />
      <DrawingSliderRow
        display={`${Math.round(GeometryNumber.read(read("opacity"), 1) * 100)}%`}
        label={t("drawing.opacity")}
        maximum={1}
        minimum={0}
        step={0.05}
        value={GeometryNumber.read(read("opacity"), 1)}
        onChange={(opacity) => onPaint("opacity", opacity >= 1 ? null : GeometryNumber.format(opacity, 2))}
      />
    </div>
  );
}
