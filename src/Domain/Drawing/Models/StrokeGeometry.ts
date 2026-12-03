import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";
import type { DrawingStroke } from "../Interfaces/DrawingStroke";

export class StrokeGeometry
{
  static box(start: Point, end: Point): Rect
  {
    return {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    };
  }

  static corners(stroke: DrawingStroke): { readonly start: Point; readonly end: Point }
  {
    const start = stroke.points[0] ?? { x: 0, y: 0 };
    const end = stroke.points[stroke.points.length - 1] ?? start;

    return { start, end };
  }

  static bounds(stroke: DrawingStroke): Rect
  {
    if (stroke.shape === "text") {
      return StrokeGeometry.textBox(stroke);
    }

    const { start, end } = StrokeGeometry.corners(stroke);

    return StrokeGeometry.box(start, end);
  }

  static polyline(stroke: DrawingStroke): readonly Point[]
  {
    if (stroke.shape === "freehand" || stroke.shape === "line") {
      return stroke.points;
    }

    const box = StrokeGeometry.bounds(stroke);

    return stroke.shape === "ellipse" ? StrokeGeometry.ellipseOutline(box) : StrokeGeometry.rectangleOutline(box);
  }

  static contains(stroke: DrawingStroke, point: Point): boolean
  {
    const box = StrokeGeometry.bounds(stroke);

    return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
  }

  private static textBox(stroke: DrawingStroke): Rect
  {
    const anchor = stroke.points[0] ?? { x: 0, y: 0 };
    const size = stroke.paint.width;
    const length = Math.max(1, (stroke.text ?? "").length);

    return { x: anchor.x, y: anchor.y - size * 0.8, width: length * size * 0.55, height: size * 1.2 };
  }

  private static rectangleOutline(box: Rect): readonly Point[]
  {
    const right = box.x + box.width;
    const bottom = box.y + box.height;

    return [
      { x: box.x, y: box.y },
      { x: right, y: box.y },
      { x: right, y: bottom },
      { x: box.x, y: bottom },
      { x: box.x, y: box.y },
    ];
  }

  private static ellipseOutline(box: Rect): readonly Point[]
  {
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const radiusX = box.width / 2;
    const radiusY = box.height / 2;
    const samples = DRAWING_GEOMETRY_CONFIG.ellipseSamples;
    const outline: Point[] = [];

    for (let step = 0; step <= samples; step += 1) {
      const angle = (step / samples) * Math.PI * 2;
      outline.push({ x: centerX + Math.cos(angle) * radiusX, y: centerY + Math.sin(angle) * radiusY });
    }

    return outline;
  }
}
