import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

import { DRAWING_GEOMETRY_CONFIG } from "../Config/DrawingGeometryConfig";
import { CLOSED_SHAPES, SHAPE_BY_TOOL } from "../Config/DrawingStrokeShapeConfig";
import type { DrawingBrush } from "../Interfaces/DrawingBrush";
import type { DrawingStroke } from "../Interfaces/DrawingStroke";
import type { StrokePaint } from "../Interfaces/StrokePaint";
import type { DrawingStrokeShape } from "../Types/DrawingStrokeShape";
import type { DrawingToolKind } from "../Types/DrawingToolKind";
import { ShapeDragConstraint } from "./ShapeDragConstraint";

export class DrawingStrokeFactory
{
  private static counter = 0;

  static nextId(): string
  {
    DrawingStrokeFactory.counter += 1;

    return `stroke-${DrawingStrokeFactory.counter}`;
  }

  static shapeFor(tool: DrawingToolKind): DrawingStrokeShape | null
  {
    return SHAPE_BY_TOOL[tool] ?? null;
  }

  static create(input: { readonly tool: DrawingToolKind; readonly brush: DrawingBrush; readonly origin: Point; readonly pixel?: number }): DrawingStroke | null
  {
    const shape = DrawingStrokeFactory.shapeFor(input.tool);

    if (shape === null || shape === "text") {
      return null;
    }

    const fitsCurves = shape === "freehand" && input.pixel !== undefined;
    const tolerancePx = DRAWING_GEOMETRY_CONFIG.fitBasePx + input.brush.smoothing * DRAWING_GEOMETRY_CONFIG.fitSmoothingPx;

    return {
      id: DrawingStrokeFactory.nextId(),
      shape,
      points: [input.origin],
      paint: DrawingStrokeFactory.paint(input.brush, shape),
      radius: input.brush.radius,
      text: null,
      ...(fitsCurves && input.pixel !== undefined ? { fitTolerance: tolerancePx * input.pixel } : {}),
    };
  }

  static createText(input: { readonly brush: DrawingBrush; readonly origin: Point; readonly text: string }): DrawingStroke | null
  {
    const text = input.text.trim();

    if (text.length === 0) {
      return null;
    }

    return {
      id: DrawingStrokeFactory.nextId(),
      shape: "text",
      points: [input.origin],
      paint: { ...DrawingStrokeFactory.paint(input.brush, "text"), fill: input.brush.color },
      radius: 0,
      text,
    };
  }

  static extend(stroke: DrawingStroke, input: { readonly point: Point; readonly origin?: Point; readonly constrain?: boolean; readonly fromCenter?: boolean }): DrawingStroke
  {
    if (stroke.shape !== "freehand") {
      const origin = input.origin ?? stroke.points[0] ?? input.point;

      return {
        ...stroke,
        points: ShapeDragConstraint.corners({ shape: stroke.shape, origin, point: input.point, constrain: input.constrain === true, fromCenter: input.fromCenter === true }),
      };
    }

    const last = stroke.points[stroke.points.length - 1];
    const tooClose = last !== undefined && Math.hypot(input.point.x - last.x, input.point.y - last.y) < DRAWING_GEOMETRY_CONFIG.minimumSampleDistance;

    if (tooClose) {
      return stroke;
    }

    return { ...stroke, points: [...stroke.points, input.point] };
  }

  static finish(stroke: DrawingStroke, input: { readonly point: Point; readonly pixel: number }): DrawingStroke
  {
    if (stroke.shape !== "freehand") {
      return stroke;
    }

    const last = stroke.points[stroke.points.length - 1];
    const reachesEnd = last === undefined || last.x !== input.point.x || last.y !== input.point.y;
    const points = reachesEnd && stroke.points.length > 1 ? [...stroke.points, input.point] : stroke.points;
    const first = points[0];
    const end = points[points.length - 1];
    const reach = DRAWING_GEOMETRY_CONFIG.closeReachPx * input.pixel;

    if (first === undefined || end === undefined || points.length < 4) {
      return { ...stroke, points };
    }

    const endsOnStart = Math.hypot(end.x - first.x, end.y - first.y) <= reach;
    const longEnough = DrawingStrokeFactory.length(points) >= reach * DRAWING_GEOMETRY_CONFIG.closeMinimumReaches;

    if (!endsOnStart || !longEnough) {
      return { ...stroke, points };
    }

    return { ...stroke, points: [...points.slice(0, -1), first], closed: true };
  }

  static isTap(stroke: DrawingStroke): boolean
  {
    return stroke.shape === "freehand" && stroke.points.length === 1;
  }

  static paintedCap(stroke: DrawingStroke): DrawingStroke["paint"]["cap"]
  {
    return DrawingStrokeFactory.isTap(stroke) && stroke.paint.cap === "butt" ? "round" : stroke.paint.cap;
  }

  static isPaintable(stroke: DrawingStroke): boolean
  {
    if (stroke.shape === "text") {
      return (stroke.text ?? "").length > 0;
    }

    if (stroke.shape === "freehand") {
      return stroke.points.length >= 1;
    }

    const start = stroke.points[0];
    const end = stroke.points[1];

    if (start === undefined || end === undefined) {
      return false;
    }

    return Math.hypot(end.x - start.x, end.y - start.y) >= DRAWING_GEOMETRY_CONFIG.minimumSampleDistance;
  }

  private static length(points: readonly Point[]): number
  {
    let total = 0;

    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1];
      const to = points[index];

      if (from !== undefined && to !== undefined) {
        total += Math.hypot(to.x - from.x, to.y - from.y);
      }
    }

    return total;
  }

  private static paint(brush: DrawingBrush, shape: DrawingStrokeShape): StrokePaint
  {
    return {
      color: brush.color,
      width: brush.width,
      opacity: brush.opacity,
      fill: CLOSED_SHAPES.has(shape) && brush.filled ? brush.color : null,
      cap: brush.cap,
      softness: brush.softness,
      dash: brush.dash,
      fontFamily: shape === "text" ? TextFontCatalog.familyOf(brush.fontId) : null,
    };
  }
}
