import type { DrawingStroke } from "@/Domain/Drawing/Interfaces/DrawingStroke";
import { DrawingStrokeFactory } from "@/Domain/Drawing/Models/DrawingStrokeFactory";
import { StrokeElementBuilder } from "@/Domain/Drawing/Models/StrokeElementBuilder";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { DrawingContinuationAnchor } from "../Interfaces/DrawingContinuationAnchor";
import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import { DrawingPathContinuation } from "./DrawingPathContinuation";
import { DrawingStrokeElements } from "./DrawingStrokeElements";

export class DrawingStrokeGesture implements DrawingGesture
{
  private stroke: DrawingStroke | null;
  private last: Point;
  private readonly context: DrawingGestureContext;
  private readonly origin: Point;
  private readonly anchor: DrawingContinuationAnchor | null;

  constructor(context: DrawingGestureContext, press: Point)
  {
    const freehand = DrawingStrokeFactory.shapeFor(context.drawing.tool) === "freehand";
    this.anchor = freehand ? DrawingPathContinuation.anchorAt(context.drawing, press, context.pixel) : null;
    this.context = context;
    this.origin = this.anchor?.point ?? press;
    this.last = this.origin;
    this.stroke = DrawingStrokeFactory.create({ tool: context.drawing.tool, brush: context.drawing.brush, origin: this.origin, pixel: context.pixel });
  }

  move(point: Point, modifiers: DrawingModifiers): void
  {
    this.last = point;

    if (this.stroke !== null) {
      this.stroke = DrawingStrokeFactory.extend(this.stroke, { point, origin: this.origin, constrain: modifiers.shift || modifiers.primary, fromCenter: modifiers.alt });
    }
  }

  end(commit: boolean): void
  {
    const drawn = this.stroke;
    const target = this.context.drawing.target;
    this.stroke = null;

    if (!commit || drawn === null || target === null || !DrawingStrokeFactory.isPaintable(drawn)) {
      return;
    }

    if (this.anchor !== null) {
      this.continuePath(this.anchor, drawn);

      return;
    }

    const stroke = DrawingStrokeFactory.finish(drawn, { point: this.last, pixel: this.context.pixel });

    const built = DrawingStrokeElements.of(stroke, target.layerId);

    if (built !== null) {
      this.context.drawing.place(built.element, built.definitions, true);
    }
  }

  private continuePath(anchor: DrawingContinuationAnchor, drawn: DrawingStroke): void
  {
    const closes = DrawingPathContinuation.closesAt(anchor, this.last, this.context.pixel);
    const end = closes ? anchor.otherEnd : this.last;
    const addition = StrokeElementBuilder.contour({ ...drawn, points: [...drawn.points, end], closed: false });

    if (addition !== null) {
      DrawingPathContinuation.commit(this.context.drawing, anchor, { addition, closes });
    }
  }

  paint(): DrawingGesturePaint
  {
    return this.stroke === null ? {} : { live: this.stroke };
  }
}
