import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import type { PathSegmentHit } from "@/Domain/Editing/Interfaces/PathSegmentHit";
import { EditMatrices } from "@/Domain/Editing/Models/EditMatrices";
import { EditPathConversion } from "@/Domain/Editing/Models/EditPathConversion";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import type { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import { PathSegmentLocator } from "@/Domain/Editing/Models/PathSegmentLocator";
import type { PathNodeType } from "@/Domain/Editing/Types/PathNodeType";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

import type { DrawingNodeTarget } from "../Interfaces/DrawingNodeTarget";
import { DrawingCommandSet } from "./DrawingCommandSet";

export class DrawingNodeTargets
{
  static of(session: LayerEditSession, selection: readonly string[]): DrawingNodeTarget | null
  {
    const key = DrawingCommandSet.nodeTarget(session, selection);
    const located = key === null ? undefined : EditTree.locate(session.root, key);

    if (key === null || located === undefined) {
      return null;
    }

    return { key, contours: EditPathConversion.contoursOf(session.root, key), toFrame: EditMatrices.elementToFrame(session.root, located.path, session.base) };
  }

  static nodeAt(target: DrawingNodeTarget, point: Point, reach: number): PathNodeRef | null
  {
    for (const [contour, entry] of target.contours.entries()) {
      for (const [node, value] of entry.nodes.entries()) {
        if (DrawingNodeTargets.near(AffineMatrix.transformPoint(target.toFrame, value.point), point, reach)) {
          return { contour, node };
        }
      }
    }

    return null;
  }

  static handleAt(target: DrawingNodeTarget, selected: readonly PathNodeRef[], point: Point, reach: number): { readonly ref: PathNodeRef; readonly side: "in" | "out" } | null
  {
    for (const ref of selected) {
      const node = target.contours[ref.contour]?.nodes[ref.node];

      for (const side of ["in", "out"] as const) {
        const handle = node?.[side] ?? null;

        if (handle !== null && DrawingNodeTargets.near(AffineMatrix.transformPoint(target.toFrame, handle), point, reach)) {
          return { ref, side };
        }
      }
    }

    return null;
  }

  static segmentAt(target: DrawingNodeTarget, point: Point, reach: number): PathSegmentHit | null
  {
    const hit = PathSegmentLocator.nearest(target.contours, point, target.toFrame);

    return hit !== null && hit.distance <= reach ? hit : null;
  }

  static hoverOutline(target: DrawingNodeTarget, point: Point, reach: number): { readonly d: string; readonly matrix: Matrix2D; readonly closed: boolean; readonly emphasis: boolean } | null
  {
    const hit = DrawingNodeTargets.segmentAt(target, point, reach);
    const controls = hit === null ? null : PathSegmentLocator.controls(target.contours, hit.segment);

    if (controls === null) {
      return null;
    }

    const [start, first, second, end] = controls.map((entry) => `${entry.x} ${entry.y}`);

    return { d: `M${start}C${first} ${second} ${end}`, matrix: target.toFrame, closed: false, emphasis: true };
  }

  static nodesIn(target: DrawingNodeTarget, rect: Rect): readonly PathNodeRef[]
  {
    const refs: PathNodeRef[] = [];

    for (const [contour, entry] of target.contours.entries()) {
      for (const [node, value] of entry.nodes.entries()) {
        const point = AffineMatrix.transformPoint(target.toFrame, value.point);

        if (point.x >= rect.x && point.y >= rect.y && point.x <= rect.x + rect.width && point.y <= rect.y + rect.height) {
          refs.push({ contour, node });
        }
      }
    }

    return refs;
  }

  static sharedType(target: DrawingNodeTarget | null, selected: readonly PathNodeRef[]): PathNodeType | null
  {
    const types = new Set(selected.map((ref) => target?.contours[ref.contour]?.nodes[ref.node]?.type));
    const [only] = [...types];

    return types.size === 1 && only !== undefined ? only : null;
  }

  private static near(left: Point, right: Point, reach: number): boolean
  {
    return Math.hypot(left.x - right.x, left.y - right.y) <= reach;
  }
}
