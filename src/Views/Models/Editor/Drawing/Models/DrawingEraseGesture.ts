import { EditEraser } from "@/Domain/Editing/Models/EditEraser";
import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import { DrawingHitTester } from "./DrawingHitTester";

export class DrawingEraseGesture implements DrawingGesture
{
  private readonly trail: Point[];
  private readonly context: DrawingGestureContext;
  private readonly width: number;

  constructor(context: DrawingGestureContext, start: Point, width: number)
  {
    this.context = context;
    this.trail = [start];
    this.width = width;
  }

  move(point: Point): void
  {
    this.trail.push(point);
  }

  end(commit: boolean): void
  {
    if (!commit) {
      return;
    }

    const { drawing, session } = this.context;
    const radius = this.radius();
    const touched = DrawingHitTester.touched(this.context.hitQuery(), this.trail, radius);

    if (touched.length === 0) {
      return;
    }

    if (drawing.options.eraserMode === "delete") {
      drawing.apply((root) => EditStructure.remove(root, touched), drawing.selection.filter((key) => !touched.includes(key)));

      return;
    }

    drawing.apply((root) => EditEraser.cut(root, touched, { trail: this.trail, radius, base: session.base }));
  }

  paint(): DrawingGesturePaint
  {
    return { trail: { points: this.trail, radius: this.radius() } };
  }

  private radius(): number
  {
    return Math.max(this.width / 2, this.context.pixel);
  }
}
