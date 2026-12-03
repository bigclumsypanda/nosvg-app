import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { DRAWING_CROSSHAIR_TOOLS, DRAWING_CURSOR_ART, DRAWING_HANDLE_CURSORS, DRAWING_RING_TOOLS } from "../Config/DrawingCursorArt";
import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import { DrawingHitTester } from "./DrawingHitTester";
import { DrawingNodeTargets } from "./DrawingNodeTargets";
import { DrawingSelectionHandles } from "./DrawingSelectionHandles";

export class DrawingCursorResolver
{
  private static readonly art = new Map<string, string>();

  static resolve(context: DrawingGestureContext, point: Point | null): string
  {
    const { drawing } = context;
    const tool = drawing.tool;

    if (DRAWING_RING_TOOLS.has(tool)) {
      return point === null ? "default" : "none";
    }

    if (DRAWING_CROSSHAIR_TOOLS.has(tool)) {
      return "crosshair";
    }

    switch (tool) {
      case "text":
        return "text";

      case "dropper":
      case "fill":
        return DrawingCursorResolver.picture(tool);

      case "select":
        return point === null ? "default" : DrawingCursorResolver.select(context, point);

      case "node":
        return point === null ? "default" : DrawingCursorResolver.node(context, point);

      default:
        return "default";
    }
  }

  private static select(context: DrawingGestureContext, point: Point): string
  {
    const { drawing, session, pixel } = context;
    const bounds = EditBounds.union(session.root, drawing.selection, session.base);
    const handle = bounds === null ? null : DrawingSelectionHandles.hit(bounds, point, pixel);

    if (handle === "rotate") {
      return DrawingCursorResolver.picture("rotate");
    }

    if (handle !== null) {
      return DRAWING_HANDLE_CURSORS[handle];
    }

    const key = DrawingHitTester.selectable(context.hitQuery(), point);

    if (key === null) {
      return "default";
    }

    return drawing.selection.includes(key) ? "move" : "pointer";
  }

  private static node(context: DrawingGestureContext, point: Point): string
  {
    const { drawing, session, pixel } = context;
    const target = DrawingNodeTargets.of(session, drawing.selection);
    const reach = DRAWING_HANDLE_STYLE.hitRadiusPx * pixel;
    const onNode = target !== null && (DrawingNodeTargets.nodeAt(target, point, reach) !== null || DrawingNodeTargets.handleAt(target, drawing.nodeSelection, point, reach) !== null);

    if (onNode) {
      return "move";
    }

    if (target !== null && DrawingNodeTargets.segmentAt(target, point, DRAWING_HANDLE_STYLE.pickSlackPx * pixel) !== null) {
      return DrawingCursorResolver.picture("bend");
    }

    return DrawingHitTester.selectable(context.hitQuery(), point) === null ? "default" : "pointer";
  }

  private static picture(name: keyof typeof DRAWING_CURSOR_ART): string
  {
    const cached = DrawingCursorResolver.art.get(name);

    if (cached !== undefined) {
      return cached;
    }

    const { paths, hotspot, fallback } = DRAWING_CURSOR_ART[name];
    const strokes = (color: string, width: number): string => `<g stroke='${color}' stroke-width='${width}'>${paths.map((d) => `<path d='${d}'/>`).join("")}</g>`;

    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke-linecap='round' stroke-linejoin='round'>${strokes("white", 4)}${
      strokes("black", 1.75)
    }</svg>`;

    const cursor = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot.x} ${hotspot.y}, ${fallback}`;
    DrawingCursorResolver.art.set(name, cursor);

    return cursor;
  }
}
