import { ShapeFactory } from "@/Domain/Editing/Models/ShapeFactory";
import { ShapePathConverter } from "@/Domain/Editing/Models/ShapePathConverter";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import { DrawingBrushPaint } from "./DrawingBrushPaint";

export class DrawingShapeGesture implements DrawingGesture
{
  private current: Point;
  private snap = false;
  private readonly context: DrawingGestureContext;
  private readonly center: Point;

  constructor(context: DrawingGestureContext, center: Point)
  {
    this.context = context;
    this.center = center;
    this.current = center;
  }

  move(point: Point, modifiers: DrawingModifiers): void
  {
    this.current = point;
    this.snap = modifiers.shift;
  }

  end(commit: boolean): void
  {
    const element = commit ? this.element() : null;

    if (element !== null) {
      this.context.drawing.place({ ...element, attrs: [...element.attrs, ...DrawingBrushPaint.dash(this.context.drawing.brush)] }, []);
    }
  }

  paint(): DrawingGesturePaint
  {
    const element = this.element();
    const d = element === null ? null : ShapePathConverter.pathData(element);

    return d === null ? {} : { outlines: [{ d, matrix: AffineMatrix.IDENTITY, closed: element?.name === "polygon" }] };
  }

  private element(): SvgElement | null
  {
    const { drawing, pixel } = this.context;
    const radius = Math.hypot(this.current.x - this.center.x, this.current.y - this.center.y);

    if (radius < pixel * 3) {
      return null;
    }

    const raw = (Math.atan2(this.current.y - this.center.y, this.current.x - this.center.x) * 180) / Math.PI;
    const rotation = this.snap ? Math.round(raw / 15) * 15 : raw;

    if (drawing.tool === "spiral") {
      return ShapeFactory.spiral({ center: this.center, radius, rotation, turns: drawing.options.spiralTurns }, DrawingBrushPaint.shape(drawing.brush, false));
    }

    return ShapeFactory.star({ center: this.center, radius, rotation, corners: drawing.options.starCorners, innerRatio: drawing.options.starRatio }, DrawingBrushPaint.shape(drawing.brush, true));
  }
}
