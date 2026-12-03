import { DRAWING_ARROW_KEYS } from "../Config/DrawingArrowKeys";
import { DRAWING_SHORTCUTS } from "../Config/DrawingShortcuts";
import type { DrawingModeController } from "../Interfaces/DrawingModeController";
import type { DrawingBezierBuilder } from "./DrawingBezierBuilder";
import { DrawingPointerInput } from "./DrawingPointerInput";

export class DrawingKeyCommands
{
  static handle(event: KeyboardEvent, input: { readonly drawing: DrawingModeController; readonly bezier: DrawingBezierBuilder }): boolean
  {
    const { drawing, bezier } = input;
    const primary = event.ctrlKey || event.metaKey;

    if (primary) {
      return DrawingKeyCommands.withPrimary(event, drawing);
    }

    if (bezier.isDrawing) {
      return DrawingKeyCommands.bezierKey(event, drawing, bezier);
    }

    switch (event.key) {
      case "Delete":
      case "Backspace":
        DrawingKeyCommands.remove(drawing);

        return true;

      case "Escape":
        DrawingKeyCommands.escape(drawing);

        return true;

      case "PageUp":
        drawing.commands.reorder("raise");

        return true;

      case "PageDown":
        drawing.commands.reorder("lower");

        return true;

      case "Home":
        drawing.commands.reorder("top");

        return true;

      case "End":
        drawing.commands.reorder("bottom");

        return true;

      default:
        return DrawingKeyCommands.nudge(event, drawing);
    }
  }

  static toolKey(event: KeyboardEvent, drawing: DrawingModeController): void
  {
    const key = event.key.toLowerCase();

    if (key === DRAWING_SHORTCUTS.handKey) {
      drawing.selectHand();
      event.preventDefault();

      return;
    }

    const tool = DRAWING_SHORTCUTS.toolKeys[key];

    if (tool !== undefined) {
      drawing.setTool(tool);
      event.preventDefault();

      return;
    }

    const step = DRAWING_SHORTCUTS.widthKeys[event.key];

    if (step !== undefined) {
      drawing.setBrush({ width: DrawingPointerInput.clampWidth(drawing.brush.width + step) });
      event.preventDefault();
    }
  }

  private static withPrimary(event: KeyboardEvent, drawing: DrawingModeController): boolean
  {
    switch (event.key.toLowerCase()) {
      case "delete":
      case "backspace":
        if (drawing.tool !== "node" || drawing.nodeSelection.length === 0) {
          return false;
        }

        drawing.nodes.removePlain();

        return true;

      case "a":
        drawing.commands.selectAll();

        return true;

      case "k":
        if (event.shiftKey) {
          drawing.commands.breakApart();
        } else {
          drawing.commands.combine();
        }

        return true;

      case "c":
        drawing.commands.copy();

        return true;

      case "x":
        drawing.commands.cut();

        return true;

      case "v":
        drawing.commands.paste();

        return true;

      case "g":
        if (event.shiftKey) {
          drawing.commands.ungroup();
        } else {
          drawing.commands.group();
        }

        return true;

      default:
        return false;
    }
  }

  private static bezierKey(event: KeyboardEvent, drawing: DrawingModeController, bezier: DrawingBezierBuilder): boolean
  {
    switch (event.key) {
      case "Enter":
        bezier.finish(drawing, false);

        return true;

      case "Escape":
        bezier.reset();

        return true;

      case "Backspace":
      case "Delete":
        bezier.removeLast();

        return true;

      default:
        return false;
    }
  }

  private static remove(drawing: DrawingModeController): void
  {
    if (drawing.tool === "node" && drawing.nodeSelection.length > 0) {
      drawing.nodes.remove();

      return;
    }

    drawing.commands.remove();
  }

  private static escape(drawing: DrawingModeController): void
  {
    if (drawing.nodeSelection.length > 0) {
      drawing.selectNodes([]);

      return;
    }

    drawing.select([]);
  }

  private static nudge(event: KeyboardEvent, drawing: DrawingModeController): boolean
  {
    const arrow = DRAWING_ARROW_KEYS[event.key];
    const distance = event.shiftKey ? DRAWING_SHORTCUTS.nudgeLarge : DRAWING_SHORTCUTS.nudge;

    if (arrow === undefined) {
      return false;
    }

    if (drawing.tool === "node" && drawing.nodeSelection.length > 0) {
      drawing.nodes.nudge(arrow.dx * distance, arrow.dy * distance);

      return true;
    }

    if (drawing.selection.length === 0 || drawing.tool !== "select") {
      return false;
    }

    drawing.commands.nudge(arrow.dx * distance, arrow.dy * distance);

    return true;
  }
}
