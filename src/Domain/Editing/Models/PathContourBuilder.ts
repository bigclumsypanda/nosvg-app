import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PATH_POINT_EPSILON } from "../Config/EditingConfig";
import type { PathContour } from "../Interfaces/PathContour";
import type { PathDraftNode } from "../Interfaces/PathDraftNode";
import type { PathNode } from "../Interfaces/PathNode";
import { PathNodeTyping } from "./PathNodeTyping";

export class PathContourBuilder
{
  private readonly contours: PathContour[] = [];
  private nodes: PathDraftNode[] = [];
  private closed = false;
  private currentPoint: Point = { x: 0, y: 0 };
  private start: Point = { x: 0, y: 0 };
  private lastCubicControl: Point | null = null;
  private lastQuadraticControl: Point | null = null;

  get current(): Point
  {
    return this.currentPoint;
  }

  moveTo(point: Point): void
  {
    this.flush();
    this.nodes = [{ point, in: null, out: null }];
    this.start = point;
    this.currentPoint = point;
    this.forgetControls();
  }

  lineTo(point: Point): void
  {
    this.ensureOpen();
    this.nodes.push({ point, in: null, out: null });
    this.currentPoint = point;
    this.forgetControls();
  }

  curveTo(c1: Point, c2: Point, point: Point): void
  {
    this.ensureOpen();
    const last = this.nodes[this.nodes.length - 1];

    if (last !== undefined) {
      last.out = PathContourBuilder.handle(c1, last.point);
    }

    this.nodes.push({ point, in: PathContourBuilder.handle(c2, point), out: null });
    this.currentPoint = point;
    this.lastCubicControl = c2;
    this.lastQuadraticControl = null;
  }

  rememberQuadraticControl(control: Point): void
  {
    this.lastQuadraticControl = control;
    this.lastCubicControl = null;
  }

  reflectedCubicControl(): Point
  {
    return PathContourBuilder.reflect(this.lastCubicControl, this.currentPoint);
  }

  reflectedQuadraticControl(): Point
  {
    return PathContourBuilder.reflect(this.lastQuadraticControl, this.currentPoint);
  }

  close(): void
  {
    const first = this.nodes[0];
    const last = this.nodes[this.nodes.length - 1];

    if (first !== undefined && last !== undefined && this.nodes.length > 1 && PathContourBuilder.same(first.point, last.point)) {
      first.in = last.in;
      this.nodes.pop();
    }

    this.closed = this.nodes.length > 0;
    this.flush();
    this.currentPoint = this.start;
    this.forgetControls();
  }

  finish(): readonly PathContour[]
  {
    this.flush();

    return this.contours;
  }

  private ensureOpen(): void
  {
    if (this.nodes.length === 0) {
      this.nodes = [{ point: this.currentPoint, in: null, out: null }];
      this.start = this.currentPoint;
    }
  }

  private flush(): void
  {
    if (this.nodes.length > 0) {
      this.contours.push({ closed: this.closed, nodes: this.nodes.map((node): PathNode => ({ ...node, type: PathNodeTyping.infer(node) })) });
    }

    this.nodes = [];
    this.closed = false;
  }

  private forgetControls(): void
  {
    this.lastCubicControl = null;
    this.lastQuadraticControl = null;
  }

  private static reflect(control: Point | null, around: Point): Point
  {
    return control === null ? around : { x: 2 * around.x - control.x, y: 2 * around.y - control.y };
  }

  private static handle(control: Point, anchor: Point): Point | null
  {
    return PathContourBuilder.same(control, anchor) ? null : control;
  }

  private static same(left: Point, right: Point): boolean
  {
    return Math.abs(left.x - right.x) < PATH_POINT_EPSILON && Math.abs(left.y - right.y) < PATH_POINT_EPSILON;
  }
}
