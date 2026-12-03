import { Brush, Circle, Eraser, Hand, Highlighter, Minus, MousePointer2, PaintBucket, Pencil, PenTool, Pipette, Shell, SplinePointer, SprayCan, Square, Star, Type } from "lucide-react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";

import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";

type ToolEntry = {
  readonly tool: DrawingToolKind | "hand";
  readonly icon: ComponentType<{ readonly "aria-hidden": "true" }>;
  readonly labelKey: string;
  readonly shortcut: string;
};

const TOOLS: readonly ToolEntry[] = [
  { tool: "hand", icon: Hand, labelKey: "workspace.toolHand", shortcut: "H" },
  { tool: "select", icon: MousePointer2, labelKey: "drawing.toolSelect", shortcut: "V" },
  { tool: "node", icon: SplinePointer, labelKey: "drawing.toolNode", shortcut: "A" },
  { tool: "dropper", icon: Pipette, labelKey: "drawing.toolDropper", shortcut: "I" },
  { tool: "fill", icon: PaintBucket, labelKey: "drawing.toolFill", shortcut: "G" },
  { tool: "text", icon: Type, labelKey: "drawing.toolText", shortcut: "T" },
  { tool: "pen", icon: Pencil, labelKey: "drawing.toolPen", shortcut: "P" },
  { tool: "brush", icon: Brush, labelKey: "drawing.toolBrush", shortcut: "B" },
  { tool: "marker", icon: Highlighter, labelKey: "drawing.toolMarker", shortcut: "M" },
  { tool: "airbrush", icon: SprayCan, labelKey: "drawing.toolAirbrush", shortcut: "N" },
  { tool: "bezier", icon: PenTool, labelKey: "drawing.toolBezier", shortcut: "U" },
  { tool: "eraser", icon: Eraser, labelKey: "drawing.toolEraser", shortcut: "E" },
  { tool: "line", icon: Minus, labelKey: "drawing.toolLine", shortcut: "L" },
  { tool: "rect", icon: Square, labelKey: "drawing.toolRect", shortcut: "R" },
  { tool: "ellipse", icon: Circle, labelKey: "drawing.toolEllipse", shortcut: "O" },
  { tool: "star", icon: Star, labelKey: "drawing.toolStar", shortcut: "S" },
  { tool: "spiral", icon: Shell, labelKey: "drawing.toolSpiral", shortcut: "J" },
];

const ITEM_CLASS = "h-8 w-full min-w-0 px-0 pointer-coarse:h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

export type DrawingToolPickerProps = {
  readonly tool: DrawingToolKind;
  readonly handActive: boolean;
  readonly onToolChange: (tool: DrawingToolKind) => void;
  readonly onHandSelect: () => void;
};

export function DrawingToolPicker({ tool, handActive, onToolChange, onHandSelect }: DrawingToolPickerProps)
{
  const { t } = useTranslation("editor");

  const pick = (value: string): void => {
    const entry = TOOLS.find((candidate) => candidate.tool === value);

    if (entry === undefined) {
      return;
    }

    if (entry.tool === "hand") {
      onHandSelect();

      return;
    }

    onToolChange(entry.tool);
  };

  return (
    <ToggleGroup
      aria-label={t("drawing.toolsLabel")}
      className="grid w-full grid-cols-6 gap-1"
      data-testid="drawing-tool-picker"
      spacing={4}
      type="single"
      value={handActive ? "hand" : tool}
      onValueChange={pick}
    >
      {TOOLS.map((entry) => (
        <ToggleGroupItem
          key={entry.tool}
          aria-label={t(entry.labelKey)}
          className={ITEM_CLASS}
          title={`${t(entry.labelKey)} (${entry.shortcut})`}
          value={entry.tool}
        >
          <entry.icon aria-hidden="true" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
