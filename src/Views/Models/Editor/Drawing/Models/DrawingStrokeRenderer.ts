import { DRAWING_GEOMETRY_CONFIG } from "@/Domain/Drawing/Config/DrawingGeometryConfig";
import type { DrawingStroke } from "@/Domain/Drawing/Interfaces/DrawingStroke";
import { DrawingStrokeFactory } from "@/Domain/Drawing/Models/DrawingStrokeFactory";
import { StrokeGeometry } from "@/Domain/Drawing/Models/StrokeGeometry";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

import { DRAWING_CURSOR_STYLE } from "../Config/DrawingPalette";
import type { DrawingOverlay } from "../Interfaces/DrawingOverlay";

export class DrawingStrokeRenderer
{
  static paint(context: CanvasRenderingContext2D, stroke: DrawingStroke): void
  {
    const { color, width, opacity, fill, dash, softness } = stroke.paint;
    context.save();
    context.globalAlpha = opacity;
    context.filter = DrawingStrokeRenderer.blurFilter(context, softness);

    if (stroke.shape === "text") {
      DrawingStrokeRenderer.paintLabel(context, stroke);
      context.restore();

      return;
    }

    const lineCap = DrawingStrokeFactory.paintedCap(stroke);

    context.lineCap = lineCap;
    context.lineJoin = lineCap === "butt" ? "miter" : "round";
    context.setLineDash(dash > 0 ? [dash, dash] : []);
    context.beginPath();
    DrawingStrokeRenderer.trace(context, stroke);

    if (fill !== null) {
      context.fillStyle = fill;
      context.fill();
    }

    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
    context.restore();
  }

  private static blurFilter(context: CanvasRenderingContext2D, softness: number): string
  {
    if (softness <= 0 || typeof context.getTransform !== "function") {
      return "none";
    }

    const matrix = context.getTransform();
    const scale = (Math.abs(matrix.a) + Math.abs(matrix.d)) / 2;

    return `blur(${(softness * scale).toFixed(2)}px)`;
  }

  private static paintLabel(context: CanvasRenderingContext2D, stroke: DrawingStroke): void
  {
    const anchor = stroke.points[0];

    if (anchor === undefined || stroke.text === null) {
      return;
    }

    context.fillStyle = stroke.paint.color;
    context.font = `${stroke.paint.width}px ${stroke.paint.fontFamily ?? TextFontCatalog.familyOf(undefined)}`;
    context.textBaseline = "alphabetic";
    context.fillText(stroke.text, anchor.x, anchor.y);
  }

  private static trace(context: CanvasRenderingContext2D, stroke: DrawingStroke): void
  {
    if (stroke.shape === "freehand") {
      DrawingStrokeRenderer.traceFreehand(context, stroke.points);

      return;
    }

    const { start, end } = StrokeGeometry.corners(stroke);

    if (stroke.shape === "line") {
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);

      return;
    }

    const box = StrokeGeometry.box(start, end);

    if (stroke.shape === "rect") {
      DrawingStrokeRenderer.traceRectangle(context, stroke, box);

      return;
    }

    context.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
  }

  private static traceRectangle(context: CanvasRenderingContext2D, stroke: DrawingStroke, box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): void
  {
    const corner = Math.min(stroke.radius, box.width / 2, box.height / 2);

    if (corner > 0 && typeof context.roundRect === "function") {
      context.roundRect(box.x, box.y, box.width, box.height, corner);

      return;
    }

    context.rect(box.x, box.y, box.width, box.height);
  }

  private static traceFreehand(context: CanvasRenderingContext2D, points: readonly Point[]): void
  {
    const first = points[0];

    if (first === undefined) {
      return;
    }

    context.moveTo(first.x, first.y);

    // Canvas (WebKit especially) strokes nothing for a zero-length segment; a tap paints the hairline's round cap instead.
    if (points.length === 1) {
      context.lineTo(first.x + DRAWING_GEOMETRY_CONFIG.dotLength, first.y);

      return;
    }

    for (let index = 1; index + 1 < points.length; index += 1) {
      const current = points[index];
      const next = points[index + 1];

      if (current === undefined || next === undefined) {
        continue;
      }

      context.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }

    const last = points[points.length - 1];

    if (last !== undefined) {
      context.lineTo(last.x, last.y);
    }
  }

  static paintCursor(context: CanvasRenderingContext2D, cursor: DrawingOverlay["cursor"], screenScale: number): void
  {
    if (cursor === null) {
      return;
    }

    const radius = Math.max(cursor.radius, DRAWING_CURSOR_STYLE.minimumRingRadiusPx / Math.max(screenScale, 0.001));
    context.save();
    context.filter = "none";
    context.setLineDash([]);
    context.globalAlpha = 1;
    context.beginPath();
    context.ellipse(cursor.center.x, cursor.center.y, radius, radius, 0, 0, Math.PI * 2);
    context.strokeStyle = cursor.erasing ? DRAWING_CURSOR_STYLE.eraserRingColor : DRAWING_CURSOR_STYLE.ringColor;
    context.lineWidth = DRAWING_CURSOR_STYLE.ringWidthPx / Math.max(screenScale, 0.001);
    context.stroke();
    context.restore();
  }
}
