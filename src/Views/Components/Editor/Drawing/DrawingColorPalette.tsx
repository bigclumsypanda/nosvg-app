import type { ReactElement } from "react";
import { HexColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";

import { Input } from "@/Views/Components/Ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import { cn } from "@/Views/Lib/Cn/cn";
import { DRAWING_SWATCHES } from "@/Views/Models/Editor/Drawing/Config/DrawingPalette";

const SWATCH_CLASS = "h-6 w-full min-w-0 rounded-md border border-black/10 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring dark:border-white/20";

const SWATCH_GRID_CLASS = "grid grid-cols-8 gap-1.5";

export type DrawingColorPaletteProps = {
  readonly color: string;
  readonly onColorChange: (color: string) => void;
};

export function DrawingColorPalette({ color, onColorChange }: DrawingColorPaletteProps)
{
  const { t } = useTranslation("editor");
  const normalized = color.toLowerCase();

  const swatch = (value: string, key: string): ReactElement => (
    <button
      key={key}
      aria-label={value}
      aria-pressed={value.toLowerCase() === normalized}
      className={cn(SWATCH_CLASS, value.toLowerCase() === normalized && "ring-2 ring-primary ring-offset-1 ring-offset-background")}
      style={{ backgroundColor: value }}
      title={value}
      type="button"
      onClick={() => onColorChange(value)}
    />
  );

  return (
    <div className="flex flex-col gap-2" data-testid="drawing-color-palette">
      <div className={SWATCH_GRID_CLASS}>
        {DRAWING_SWATCHES.map((value) => swatch(value, value))}
      </div>
      <div className="flex items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <button
              aria-label={t("drawing.pickColor")}
              className="size-7 shrink-0 rounded-md border border-black/10 outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-white/20"
              style={{ backgroundColor: color }}
              title={t("drawing.pickColor")}
              type="button"
            />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-2">
            <HexColorPicker color={color} style={{ height: "10rem", width: "100%" }} onChange={onColorChange} />
          </PopoverContent>
        </Popover>
        <Input
          aria-label={t("drawing.colorCode")}
          className="h-7 min-w-0 flex-1 font-mono text-[11px] uppercase"
          spellCheck={false}
          type="text"
          value={color}
          onChange={(event) => onColorChange(event.currentTarget.value)}
        />
      </div>
    </div>
  );
}
