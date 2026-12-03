import type { LocatedElement } from "@/Domain/Editing/Interfaces/LocatedElement";
import { EditBounds } from "@/Domain/Editing/Models/EditBounds";
import { EditMatrices } from "@/Domain/Editing/Models/EditMatrices";
import { EditPaint } from "@/Domain/Editing/Models/EditPaint";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { ShapePathConverter } from "@/Domain/Editing/Models/ShapePathConverter";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DrawingHitQuery } from "../Interfaces/DrawingHitQuery";

export class DrawingHitTester
{
  private static readonly paths = new WeakMap<SvgElement, Path2D | null>();
  private static context: CanvasRenderingContext2D | null | undefined;

  static deepest(query: DrawingHitQuery, point: Point): LocatedElement | null
  {
    const candidates = DrawingHitTester.candidates(query);

    for (const candidate of [...candidates].reverse()) {
      if (DrawingHitTester.contains(query, candidate, point, query.tolerance)) {
        return candidate;
      }
    }

    return null;
  }

  static selectable(query: DrawingHitQuery, point: Point, scopeKey: string | null = null): string | null
  {
    const hit = DrawingHitTester.deepest(query, point);

    return hit === null ? null : DrawingHitTester.lift(query.root, hit, scopeKey);
  }

  static touched(query: DrawingHitQuery, trail: readonly Point[], radius: number): readonly string[]
  {
    const keys: string[] = [];

    for (const candidate of DrawingHitTester.candidates(query)) {
      if (trail.some((point) => DrawingHitTester.contains(query, candidate, point, radius))) {
        keys.push(EditTree.keyOf(candidate.node) ?? "");
      }
    }

    return keys;
  }

  static inside(query: DrawingHitQuery, rect: Rect, scopeKey: string | null = null): readonly string[]
  {
    const scope = scopeKey === null ? { node: query.root, path: [] } : EditTree.locate(query.root, scopeKey);

    if (scope === undefined) {
      return [];
    }

    return scope.node.children
      .filter((child): child is SvgElement => EditTree.isObject(child))
      .map((child) => EditTree.keyOf(child) ?? "")
      .filter((key) => !query.locked.has(key))
      .filter((key) => {
        const bounds = EditBounds.of(query.root, key, query.base);

        return bounds !== null && bounds.x >= rect.x && bounds.y >= rect.y && bounds.x + bounds.width <= rect.x + rect.width && bounds.y + bounds.height <= rect.y + rect.height;
      });
  }

  static lift(root: SvgElement, hit: LocatedElement, scopeKey: string | null): string | null
  {
    const scope = scopeKey === null ? { path: [] as readonly number[] } : EditTree.locate(root, scopeKey);

    if (scope === undefined || !scope.path.every((index, depth) => hit.path[depth] === index) || hit.path.length <= scope.path.length) {
      return EditTree.keyOf(hit.node) ?? null;
    }

    let node = root;

    for (const index of hit.path.slice(0, scope.path.length + 1)) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        break;
      }

      node = child;
    }

    return EditTree.keyOf(node) ?? null;
  }

  private static candidates(query: DrawingHitQuery): readonly LocatedElement[]
  {
    return EditTree.descendants(query.root).filter((entry) => !EditTree.isGroup(entry.node) && DrawingHitTester.pickable(query, entry));
  }

  private static pickable(query: DrawingHitQuery, entry: LocatedElement): boolean
  {
    let node = query.root;

    for (const index of entry.path) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        return false;
      }

      node = child;
      const hidden = EditPaint.read(node, "display") === "none" || EditPaint.read(node, "visibility") === "hidden";

      if (hidden || query.locked.has(EditTree.keyOf(node) ?? "")) {
        return false;
      }
    }

    return true;
  }

  private static contains(query: DrawingHitQuery, entry: LocatedElement, point: Point, slack: number): boolean
  {
    const path = DrawingHitTester.pathOf(entry.node);
    const context = DrawingHitTester.canvas();

    if (path === null || context === null) {
      return DrawingHitTester.inBox(EditBounds.of(query.root, EditTree.keyOf(entry.node) ?? "", query.base), point, slack);
    }

    const toLocal = AffineMatrix.invert(EditMatrices.elementToFrame(query.root, entry.path, query.base));
    const local = AffineMatrix.transformPoint(toLocal, point);
    const localSlack = slack * Math.sqrt(Math.abs(DrawingHitTester.determinant(toLocal)));
    const fill = EditPaint.inherited(query.root, entry.path, "fill");
    const stroke = EditPaint.inherited(query.root, entry.path, "stroke");
    const filled = fill !== "none" && entry.node.name !== "line" && entry.node.name !== "polyline";
    const rule = EditPaint.inherited(query.root, entry.path, "fill-rule") === "evenodd" ? "evenodd" : "nonzero";

    if (filled && context.isPointInPath(path, local.x, local.y, rule)) {
      return true;
    }

    const strokeWidth = stroke === undefined || stroke === "none" ? 0 : GeometryNumber.read(EditPaint.inherited(query.root, entry.path, "stroke-width"), 1);
    context.lineWidth = strokeWidth + localSlack * 2;

    return context.isPointInStroke(path, local.x, local.y);
  }

  private static pathOf(node: SvgElement): Path2D | null
  {
    const cached = DrawingHitTester.paths.get(node);

    if (cached !== undefined) {
      return cached;
    }

    const data = ShapePathConverter.pathData(node);
    const path = data === null || typeof Path2D === "undefined" ? null : new Path2D(data);
    DrawingHitTester.paths.set(node, path);

    return path;
  }

  private static canvas(): CanvasRenderingContext2D | null
  {
    if (DrawingHitTester.context === undefined) {
      DrawingHitTester.context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    }

    return DrawingHitTester.context;
  }

  private static inBox(bounds: Rect | null, point: Point, slack: number): boolean
  {
    return bounds !== null && point.x >= bounds.x - slack && point.x <= bounds.x + bounds.width + slack && point.y >= bounds.y - slack && point.y <= bounds.y + bounds.height + slack;
  }

  private static determinant(matrix: Matrix2D): number
  {
    return matrix.a * matrix.d - matrix.b * matrix.c;
  }
}
