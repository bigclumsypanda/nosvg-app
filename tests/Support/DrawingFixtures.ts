import { DRAWING_DEFAULT_COLOR, DRAWING_TOOL_PRESETS } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";

export function drawingBrush(overrides: Partial<DrawingBrush> = {}): DrawingBrush
{
  return { color: DRAWING_DEFAULT_COLOR, ...DRAWING_TOOL_PRESETS.pen, ...overrides };
}
