import { DRAWING_GEOMETRY_CONFIG } from "@/Domain/Drawing/Config/DrawingGeometryConfig";
import type { PathNode } from "@/Domain/Editing/Interfaces/PathNode";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { ShapeFactory } from "@/Domain/Editing/Models/ShapeFactory";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { AngleSnap } from "@/Domain/Geometry/Models/AngleSnap";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingContinuationAnchor } from "../Interfaces/DrawingContinuationAnchor";
import type { DrawingGesturePaint } from "../Interfaces/DrawingGesturePaint";
import type { DrawingModeController } from "../Interfaces/DrawingModeController";
import type { DrawingModifiers } from "../Interfaces/DrawingModifiers";
import { DrawingBrushPaint } from "./DrawingBrushPaint";
import { DrawingPathContinuation } from "./DrawingPathContinuation";

export class DrawingBezierBuilder
{
  private nodes: PathNode[] = [];
  private dragging = false;
  private cursor: Point | null = null;
  private snapCursor = false;
  private anchor: DrawingContinuationAnchor | null = null;

  get isDrawing(): boolean
  {
    return this.nodes.length > 0;
  }

  press(drawing: DrawingModeController, point: Point, input: { readonly pixel: number; readonly modifiers: DrawingModifiers }): boolean
  {
    const first = this.nodes[0];
    const closes = first !== undefined && this.nodes.length >= 2 && Math.hypot(point.x - first.point.x, point.y - first.point.y) <= DRAWING_HANDLE_STYLE.hitRadiusPx * input.pixel;

    if (closes && this.anchor === null) {
      this.finish(drawing, true);

      return true;
    }

    if (this.anchor !== null && DrawingPathContinuation.closesAt(this.anchor, point, input.pixel)) {
      this.nodes.push({ point: this.anchor.otherEnd, in: null, out: null, type: "cusp" });
      this.finish(drawing, true);

      return true;
    }

    if (this.nodes.length === 0) {
      this.anchor = DrawingPathContinuation.anchorAt(drawing, point, input.pixel);
    }

    this.nodes.push({ point: this.anchor !== null && this.nodes.length === 0 ? this.anchor.point : this.placed(point, input.modifiers.primary), in: null, out: null, type: "cusp" });
    this.dragging = !drawing.options.bezierPolyline;

    return false;
  }

  drag(point: Point, modifiers: DrawingModifiers): void
  {
    this.cursor = point;
    const last = this.nodes[this.nodes.length - 1];

    if (!this.dragging || last === undefined || Math.hypot(point.x - last.point.x, point.y - last.point.y) < 0.5) {
      return;
    }

    const out = modifiers.primary ? AngleSnap.snap(last.point, point, DRAWING_GEOMETRY_CONFIG.angleStepDegrees) : point;

    if (modifiers.shift) {
      this.nodes[this.nodes.length - 1] = { ...last, out, type: "cusp" };

      return;
    }

    const mirror = { x: 2 * last.point.x - out.x, y: 2 * last.point.y - out.y };
    this.nodes[this.nodes.length - 1] = { ...last, out, in: mirror, type: "symmetric" };
  }

  release(): void
  {
    this.dragging = false;
  }

  hover(point: Point | null, modifiers?: DrawingModifiers): void
  {
    this.cursor = point;
    this.snapCursor = modifiers?.primary === true;
  }

  finish(drawing: DrawingModeController, closed: boolean): void
  {
    const anchor = this.anchor;

    if (anchor !== null) {
      const nodes = this.nodes;
      this.reset();

      if (nodes.length >= 2) {
        DrawingPathContinuation.commit(drawing, anchor, { addition: { closed: false, nodes }, closes: closed });
      }

      return;
    }

    const element = this.element(drawing, closed);
    this.reset();

    if (element !== null) {
      drawing.place(element, [], true);
    }
  }

  removeLast(): void
  {
    this.nodes.pop();
  }

  reset(): void
  {
    this.nodes = [];
    this.dragging = false;
    this.anchor = null;
  }

  paint(): DrawingGesturePaint
  {
    if (this.nodes.length === 0) {
      return {};
    }

    const withCursor = this.cursor === null || this.dragging ? this.nodes : [...this.nodes, { point: this.placed(this.cursor, this.snapCursor), in: null, out: null, type: "cusp" as const }];
    const outlines = [{ d: PathModel.serialize([{ closed: false, nodes: withCursor }]), matrix: AffineMatrix.IDENTITY, closed: false }];
    const handles = this.handleLines();

    return { outlines: handles === null ? outlines : [...outlines, { d: handles, matrix: AffineMatrix.IDENTITY, closed: false }] };
  }

  private placed(point: Point, snap: boolean): Point
  {
    const previous = this.nodes[this.nodes.length - 1];

    return snap && previous !== undefined ? AngleSnap.snap(previous.point, point, DRAWING_GEOMETRY_CONFIG.angleStepDegrees) : point;
  }

  private handleLines(): string | null
  {
    const last = this.nodes[this.nodes.length - 1];

    if (last === undefined || (last.in === null && last.out === null)) {
      return null;
    }

    const anchor = `${last.point.x} ${last.point.y}`;

    return [last.in, last.out].filter((handle): handle is Point => handle !== null).map((handle) => `M${anchor}L${handle.x} ${handle.y}`).join("");
  }

  private element(drawing: DrawingModeController, closed: boolean): SvgElement | null
  {
    if (this.nodes.length < 2) {
      return null;
    }

    const d = PathModel.serialize([{ closed, nodes: this.nodes }]);
    const paint = ShapeFactory.paint(DrawingBrushPaint.shape(drawing.brush, closed));

    return { kind: "element", name: "path", attrs: [["d", d], ...paint, ...DrawingBrushPaint.dash(drawing.brush)], children: [] };
  }
}
