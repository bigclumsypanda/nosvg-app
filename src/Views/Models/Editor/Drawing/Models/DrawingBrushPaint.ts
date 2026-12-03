import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { ShapePaint } from "@/Domain/Editing/Interfaces/ShapePaint";
import { PathModel } from "@/Domain/Editing/Models/PathModel";

export class DrawingBrushPaint
{
  static shape(brush: DrawingBrush, closed: boolean): ShapePaint
  {
    return { stroke: brush.color, strokeWidth: brush.width, fill: closed && brush.filled ? brush.color : null, opacity: brush.opacity };
  }

  static dash(brush: DrawingBrush): readonly (readonly [string, string])[]
  {
    return brush.dash > 0 ? [["stroke-dasharray", `${PathModel.number(brush.dash)} ${PathModel.number(brush.dash)}`]] : [];
  }
}
