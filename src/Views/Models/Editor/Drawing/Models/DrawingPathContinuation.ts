import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { EditMatrices } from "@/Domain/Editing/Models/EditMatrices";
import { EditPathConversion } from "@/Domain/Editing/Models/EditPathConversion";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { PathContinuation } from "@/Domain/Editing/Models/PathContinuation";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingContinuationAnchor } from "../Interfaces/DrawingContinuationAnchor";
import type { DrawingModeController } from "../Interfaces/DrawingModeController";

export class DrawingPathContinuation
{
  static anchorAt(drawing: DrawingModeController, point: Point, pixel: number): DrawingContinuationAnchor | null
  {
    const session = drawing.session;
    const reach = DRAWING_HANDLE_STYLE.hitRadiusPx * pixel;

    if (session === null) {
      return null;
    }

    for (const key of drawing.selection) {
      const located = EditTree.locate(session.root, key);

      if (located === undefined || located.node.name !== "path") {
        continue;
      }

      const contours = EditPathConversion.contoursOf(session.root, key);
      const toFrame = EditMatrices.elementToFrame(session.root, located.path, session.base);
      const anchor = DrawingPathContinuation.endNear({ key, contours, toFrame }, point, reach);

      if (anchor !== null) {
        return anchor;
      }
    }

    return null;
  }

  static closesAt(anchor: DrawingContinuationAnchor, point: Point, pixel: number): boolean
  {
    return Math.hypot(point.x - anchor.otherEnd.x, point.y - anchor.otherEnd.y) <= DRAWING_HANDLE_STYLE.hitRadiusPx * pixel;
  }

  static commit(drawing: DrawingModeController, anchor: DrawingContinuationAnchor, input: { readonly addition: PathContour; readonly closes: boolean }): void
  {
    const [local] = PathModel.transform([input.addition], AffineMatrix.invert(anchor.toFrame));

    if (local === undefined) {
      return;
    }

    const contours = PathContinuation.append(anchor.contours, anchor, { addition: local, closes: input.closes });
    drawing.apply((root) => EditPathConversion.setContours(root, anchor.key, contours), [anchor.key]);
  }

  private static endNear(path: Pick<DrawingContinuationAnchor, "key" | "contours" | "toFrame">, point: Point, reach: number): DrawingContinuationAnchor | null
  {
    for (const [index, contour] of path.contours.entries()) {
      const first = contour.nodes[0];
      const last = contour.nodes[contour.nodes.length - 1];

      if (contour.closed || first === undefined || last === undefined || contour.nodes.length < 2) {
        continue;
      }

      const start = AffineMatrix.transformPoint(path.toFrame, first.point);
      const end = AffineMatrix.transformPoint(path.toFrame, last.point);

      for (const [anchorPoint, otherEnd, atStart] of [[start, end, true], [end, start, false]] as const) {
        if (Math.hypot(point.x - anchorPoint.x, point.y - anchorPoint.y) <= reach) {
          return { ...path, contour: index, atStart, point: anchorPoint, otherEnd };
        }
      }
    }

    return null;
  }
}
