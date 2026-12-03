import { EditPaint } from "@/Domain/Editing/Models/EditPaint";
import { EditPaintOperations } from "@/Domain/Editing/Models/EditPaintOperations";
import { EditPathConversion } from "@/Domain/Editing/Models/EditPathConversion";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { PathSegmentEditing } from "@/Domain/Editing/Models/PathSegmentEditing";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import { DrawingEraseGesture } from "./DrawingEraseGesture";
import { DrawingHitTester } from "./DrawingHitTester";
import { DrawingNodeGesture } from "./DrawingNodeGesture";
import { DrawingNodeTargets } from "./DrawingNodeTargets";
import { DrawingSelectGesture } from "./DrawingSelectGesture";
import { DrawingShapeGesture } from "./DrawingShapeGesture";
import { DrawingStrokeGesture } from "./DrawingStrokeGesture";

export class DrawingCanvasClicks
{
  static modifiers(event: { readonly shiftKey: boolean; readonly altKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean }): DrawingModifiers
  {
    return { shift: event.shiftKey, alt: event.altKey, primary: event.ctrlKey || event.metaKey };
  }

  static gestureFor(context: DrawingGestureContext, point: Point, modifiers: DrawingModifiers): DrawingGesture
  {
    switch (context.drawing.tool) {
      case "select":
        return new DrawingSelectGesture(context, point, modifiers);

      case "node":
        return new DrawingNodeGesture(context, point, modifiers);

      case "eraser":
        return new DrawingEraseGesture(context, point, context.drawing.brush.width);

      case "star":
      case "spiral":
        return new DrawingShapeGesture(context, point);

      default:
        return new DrawingStrokeGesture(context, point);
    }
  }

  static pick(context: DrawingGestureContext, point: Point, modifiers: DrawingModifiers): void
  {
    const { drawing, session } = context;
    const hit = DrawingHitTester.deepest(context.hitQuery(), point);

    if (hit === null) {
      return;
    }

    const property = modifiers.shift ? "stroke" : "fill";
    const key = EditTree.keyOf(hit.node) ?? "";

    if (drawing.tool === "fill") {
      drawing.apply((root) => EditPaintOperations.set(root, [key], { property, value: drawing.brush.color }));

      return;
    }

    const color = EditPaint.inherited(session.root, hit.path, property) ?? EditPaint.inherited(session.root, hit.path, property === "fill" ? "stroke" : "fill");

    if (color === undefined || color === "none" || color.startsWith("url(")) {
      return;
    }

    if (drawing.selection.length > 0) {
      drawing.commands.setPaint(property, color);

      return;
    }

    drawing.setBrush({ color });
  }

  static insertNode(context: DrawingGestureContext, point: Point): boolean
  {
    const { drawing, session, pixel } = context;
    const target = DrawingNodeTargets.of(session, drawing.selection);
    const hit = target === null ? null : DrawingNodeTargets.segmentAt(target, point, DRAWING_HANDLE_STYLE.pickSlackPx * pixel);

    if (target === null || hit === null) {
      return false;
    }

    const inserted = PathSegmentEditing.insertAt(target.contours, hit.segment, hit.t);
    drawing.apply((root) => EditPathConversion.setContours(root, target.key, inserted.contours));
    drawing.selectNodes([inserted.node]);

    return true;
  }

  static enterNodes(context: DrawingGestureContext, point: Point): boolean
  {
    const { drawing } = context;

    if (drawing.tool !== "select") {
      return false;
    }

    const hit = DrawingHitTester.deepest(context.hitQuery(), point);
    const key = hit === null ? null : EditTree.keyOf(hit.node) ?? null;

    if (key === null || EditPathConversion.contoursOf(context.session.root, key).length === 0) {
      return false;
    }

    drawing.select([key]);
    drawing.setTool("node");

    return true;
  }
}
