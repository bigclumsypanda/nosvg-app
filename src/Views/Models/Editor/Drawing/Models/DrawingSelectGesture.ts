import type { SnapResult } from "@/Domain/Editing/Interfaces/SnapResult";
import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditSnapping } from "@/Domain/Editing/Models/EditSnapping";
import { EditTransforms } from "@/Domain/Editing/Models/EditTransforms";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { AngleSnap } from "@/Domain/Geometry/Models/AngleSnap";

import { DRAWING_SNAP_CONFIG } from "../Config/DrawingSnapConfig";
import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import type { DrawingSelectGestureMode } from "../Types/DrawingSelectGestureMode";
import { DrawingHitTester } from "./DrawingHitTester";
import { DrawingSelectionHandles } from "./DrawingSelectionHandles";
import { DrawingSnapTargets } from "./DrawingSnapTargets";

export class DrawingSelectGesture implements DrawingGesture
{
  private current: Point;
  private modifiers: DrawingModifiers;
  private readonly mode: DrawingSelectGestureMode;
  private readonly context: DrawingGestureContext;
  private readonly start: Point;
  private readonly selectionBefore: readonly string[];

  constructor(context: DrawingGestureContext, start: Point, modifiers: DrawingModifiers)
  {
    this.context = context;
    this.start = start;
    this.current = start;
    this.modifiers = modifiers;
    this.selectionBefore = context.drawing.selection;
    this.mode = this.begin();
  }

  move(point: Point, modifiers: DrawingModifiers): void
  {
    this.current = point;
    this.modifiers = modifiers;
  }

  end(commit: boolean): void
  {
    const { drawing, session } = this.context;

    if (!commit) {
      drawing.select(this.selectionBefore);

      return;
    }

    if (!this.moved()) {
      return;
    }

    if (this.mode.kind === "move" || this.mode.kind === "transform") {
      const keys = this.mode.keys;
      const delta = this.matrix();
      drawing.apply((root) => EditTransforms.apply(root, keys, { delta, base: session.base }));

      return;
    }

    if (this.mode.kind === "marquee") {
      const inside = DrawingHitTester.inside(this.context.hitQuery(), this.rect());
      drawing.select(this.mode.additive ? [...new Set([...drawing.selection, ...inside])] : inside);
    }
  }

  paint(): DrawingGesturePaint
  {
    if (!this.moved()) {
      return {};
    }

    if (this.mode.kind === "move") {
      return { drag: { keys: this.mode.keys, matrix: this.matrix() }, guides: this.snapped().guides };
    }

    if (this.mode.kind === "transform") {
      return { drag: { keys: this.mode.keys, matrix: this.matrix() } };
    }

    return this.mode.kind === "marquee" ? { marquee: this.rect() } : {};
  }

  private begin(): DrawingSelectGestureMode
  {
    const { drawing, session, pixel } = this.context;
    const bounds = EditBounds.union(session.root, drawing.selection, session.base);
    const handle = bounds === null ? null : DrawingSelectionHandles.hit(bounds, this.start, pixel);

    if (bounds !== null && handle !== null) {
      return { kind: "transform", keys: drawing.selection, handle, bounds };
    }

    const key = this.modifiers.primary ? this.deepestKey() : DrawingHitTester.selectable(this.context.hitQuery(), this.start);

    if (key === null) {
      if (!this.modifiers.shift) {
        drawing.select([]);
      }

      return { kind: "marquee", additive: this.modifiers.shift };
    }

    if (this.modifiers.shift) {
      drawing.select(drawing.selection.includes(key) ? drawing.selection.filter((selected) => selected !== key) : [...drawing.selection, key]);

      return { kind: "none" };
    }

    const keys = drawing.selection.includes(key) ? drawing.selection : [key];
    drawing.select(keys);

    return { kind: "move", keys, bounds: EditBounds.union(session.root, keys, session.base), targets: DrawingSnapTargets.of(this.context, keys) };
  }

  private deepestKey(): string | null
  {
    const hit = DrawingHitTester.deepest(this.context.hitQuery(), this.start);

    return hit === null ? null : EditTree.keyOf(hit.node) ?? null;
  }

  private matrix(): Matrix2D
  {
    if (this.mode.kind === "transform") {
      return DrawingSelectionHandles.drag({
        handle: this.mode.handle,
        bounds: this.mode.bounds,
        start: this.start,
        current: this.current,
        proportional: this.modifiers.shift,
        fromCenter: this.modifiers.alt,
      });
    }

    return AffineMatrix.translation(this.snapped().delta);
  }

  private snapped(): SnapResult
  {
    const raw = { x: this.current.x - this.start.x, y: this.current.y - this.start.y };
    const delta = this.modifiers.primary ? AngleSnap.dominantAxis(raw) : raw;
    const { drawing, pixel } = this.context;

    if (this.mode.kind !== "move" || this.mode.bounds === null || !drawing.options.snap || this.modifiers.alt || this.modifiers.primary) {
      return { delta, guides: [] };
    }

    return EditSnapping.snap(this.mode.bounds, delta, { targets: this.mode.targets, threshold: DRAWING_SNAP_CONFIG.thresholdPx * pixel });
  }

  private rect(): Rect
  {
    return {
      x: Math.min(this.start.x, this.current.x),
      y: Math.min(this.start.y, this.current.y),
      width: Math.abs(this.current.x - this.start.x),
      height: Math.abs(this.current.y - this.start.y),
    };
  }

  private moved(): boolean
  {
    return Math.hypot(this.current.x - this.start.x, this.current.y - this.start.y) > this.context.pixel * 2;
  }
}
