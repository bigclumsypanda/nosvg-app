import { DRAWING_GEOMETRY_CONFIG } from "@/Domain/Drawing/Config/DrawingGeometryConfig";
import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import { EditPathConversion } from "@/Domain/Editing/Models/EditPathConversion";
import { PathNodeEditing } from "@/Domain/Editing/Models/PathNodeEditing";
import { PathSegmentEditing } from "@/Domain/Editing/Models/PathSegmentEditing";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { AngleSnap } from "@/Domain/Geometry/Models/AngleSnap";

import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingGesture } from "../Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import type { DrawingNodeGestureMode } from "../Types/DrawingNodeGestureMode";
import { DrawingHitTester } from "./DrawingHitTester";
import { DrawingNodeTargets } from "./DrawingNodeTargets";

export class DrawingNodeGesture implements DrawingGesture
{
  private current: Point;
  private modifiers: DrawingModifiers;
  private readonly mode: DrawingNodeGestureMode;
  private readonly context: DrawingGestureContext;
  private readonly start: Point;
  private readonly pressModifiers: DrawingModifiers;

  constructor(context: DrawingGestureContext, start: Point, modifiers: DrawingModifiers)
  {
    this.context = context;
    this.start = start;
    this.current = start;
    this.modifiers = modifiers;
    this.pressModifiers = modifiers;
    this.mode = this.begin(modifiers);
  }

  move(point: Point, modifiers: DrawingModifiers): void
  {
    this.current = point;
    this.modifiers = modifiers;
    const { session, drawing } = this.context;

    if (this.mode.kind === "marquee" || this.mode.kind === "none") {
      return;
    }

    session.preview(EditPathConversion.setContours(session.root, this.mode.target.key, this.dragged()));
    drawing.notifyChanged();
  }

  end(commit: boolean): void
  {
    const { session, drawing } = this.context;

    if (this.mode.kind === "nodes" || this.mode.kind === "handle" || this.mode.kind === "segment") {
      session.endPreview(commit && this.moved());
      drawing.notifyChanged();
      this.toggleOnClick(commit);

      return;
    }

    if (this.mode.kind === "marquee" && commit && this.moved() && this.mode.target !== null) {
      const inside = DrawingNodeTargets.nodesIn(this.mode.target, this.rect());
      drawing.selectNodes(this.mode.additive ? [...drawing.nodeSelection, ...inside] : inside);
    }
  }

  paint(): DrawingGesturePaint
  {
    return this.mode.kind === "marquee" && this.moved() ? { marquee: this.rect() } : {};
  }

  private begin(modifiers: DrawingModifiers): DrawingNodeGestureMode
  {
    const { session, drawing, pixel } = this.context;
    const target = DrawingNodeTargets.of(session, drawing.selection);
    const reach = DRAWING_HANDLE_STYLE.hitRadiusPx * pixel;

    if (target !== null) {
      const handle = DrawingNodeTargets.handleAt(target, drawing.nodeSelection, this.start, reach);

      if (handle !== null) {
        return { kind: "handle", target, ...handle };
      }

      const node = DrawingNodeTargets.nodeAt(target, this.start, reach);

      if (node !== null) {
        return { kind: "nodes", target, refs: this.pickNode(node, modifiers.shift) };
      }

      const segment = DrawingNodeTargets.segmentAt(target, this.start, DRAWING_HANDLE_STYLE.pickSlackPx * pixel);

      if (segment !== null) {
        this.pickSegmentEnds(segment.segment.contour, [segment.segment.from, segment.segment.to], modifiers.shift);

        return { kind: "segment", target, segment: segment.segment, t: segment.t };
      }
    }

    const key = DrawingHitTester.selectable(this.context.hitQuery(), this.start);

    if (key !== null && key !== target?.key) {
      drawing.select([key]);

      return { kind: "none" };
    }

    if (!modifiers.shift) {
      drawing.selectNodes([]);
    }

    return { kind: "marquee", target, additive: modifiers.shift };
  }

  private pickNode(node: PathNodeRef, additive: boolean): readonly PathNodeRef[]
  {
    const { drawing } = this.context;
    const already = drawing.nodeSelection.some((ref) => ref.contour === node.contour && ref.node === node.node);
    let refs: readonly PathNodeRef[] = [node];

    if (already) {
      refs = drawing.nodeSelection;
    } else if (additive) {
      refs = [...drawing.nodeSelection, node];
    }

    drawing.selectNodes(refs);

    return refs;
  }

  private pickSegmentEnds(contour: number, nodes: readonly number[], additive: boolean): void
  {
    const { drawing } = this.context;
    const ends = nodes.map((node) => ({ contour, node }));
    drawing.selectNodes(additive ? [...drawing.nodeSelection, ...ends] : ends);
  }

  private toggleOnClick(commit: boolean): void
  {
    if (!commit || this.mode.kind !== "nodes" || !this.pressModifiers.primary || this.moved()) {
      return;
    }

    const shared = DrawingNodeTargets.sharedType(this.mode.target, this.context.drawing.nodeSelection);
    this.context.drawing.nodes.setType(shared === "cusp" ? "smooth" : "cusp");
  }

  private dragged(): readonly PathContour[]
  {
    if (this.mode.kind === "marquee" || this.mode.kind === "none") {
      return [];
    }

    const { target } = this.mode;
    const toLocal = AffineMatrix.invert(target.toFrame);

    if (this.mode.kind === "handle") {
      const node = PathNodeEditing.nodeAt(target.contours, this.mode.ref);
      const pointer = AffineMatrix.transformPoint(toLocal, this.current);
      const local = this.modifiers.primary && node !== undefined ? AngleSnap.snap(node.point, pointer, DRAWING_GEOMETRY_CONFIG.angleStepDegrees) : pointer;

      return PathNodeEditing.moveHandle(target.contours, this.mode.ref, { side: this.mode.side, point: local });
    }

    const from = AffineMatrix.transformPoint(toLocal, this.start);
    const to = AffineMatrix.transformPoint(toLocal, this.current);
    const raw = { x: to.x - from.x, y: to.y - from.y };

    if (this.mode.kind === "segment") {
      return PathSegmentEditing.drag(target.contours, this.mode.segment, { t: this.mode.t, delta: raw });
    }

    return PathNodeEditing.moveNodes(target.contours, this.mode.refs, this.modifiers.primary ? AngleSnap.dominantAxis(raw) : raw);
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
    return Math.hypot(this.current.x - this.start.x, this.current.y - this.start.y) > this.context.pixel;
  }
}
