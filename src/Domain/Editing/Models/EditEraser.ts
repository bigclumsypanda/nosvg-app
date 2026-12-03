import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { GeometryNumber } from "@/Domain/Geometry/Models/GeometryNumber";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { ERASER_CONFIG } from "../Config/EditingConfig";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import type { PathContour } from "../Interfaces/PathContour";
import { EditMatrices } from "./EditMatrices";
import { EditPaint } from "./EditPaint";
import { EditPathConversion } from "./EditPathConversion";
import { EditTree } from "./EditTree";
import { EraserOutline } from "./EraserOutline";
import { PathBooleans } from "./PathBooleans";
import { PathFlattener } from "./PathFlattener";
import { PathModel } from "./PathModel";
import { PathSimplifier } from "./PathSimplifier";
import { ShapePathConverter } from "./ShapePathConverter";

export class EditEraser
{
  static cut(root: SvgElement, keys: readonly string[], input: { readonly trail: readonly Point[]; readonly radius: number; readonly base: Matrix2D }): SvgElement
  {
    let current = root;

    for (const key of keys) {
      const located = EditTree.locate(current, key);

      if (located === undefined || !ShapePathConverter.isShape(located.node)) {
        continue;
      }

      const toLocal = AffineMatrix.invert(EditMatrices.elementToFrame(current, located.path, input.base));
      const trail = input.trail.map((point) => AffineMatrix.transformPoint(toLocal, point));
      const radius = input.radius * Math.sqrt(Math.abs(toLocal.a * toLocal.d - toLocal.b * toLocal.c));
      const contours = EditEraser.isFilled(current, located) ? EditEraser.cutArea(located.node, trail, radius) : EditEraser.cutLine(located.node, trail, radius);

      if (contours !== null) {
        current = EditPathConversion.setContours(current, key, contours);
      }
    }

    return current;
  }

  private static isFilled(root: SvgElement, located: LocatedElement): boolean
  {
    const fill = EditPaint.inherited(root, located.path, "fill");
    const lineOnly = located.node.name === "line" || located.node.name === "polyline";

    return !lineOnly && fill !== "none" && fill !== "transparent";
  }

  private static cutArea(node: SvgElement, trail: readonly Point[], radius: number): readonly PathContour[] | null
  {
    const own = ShapePathConverter.contours(node).map((contour) => ({ ...contour, closed: true }));

    if (!EditEraser.reaches(own, trail, radius)) {
      return null;
    }

    const eraser = EraserOutline.pathData(trail, radius);
    const results = PathBooleans.run([{ d: PathModel.serialize(own), evenOdd: EditPaint.read(node, "fill-rule") === "evenodd" }, { d: eraser, evenOdd: false }], "difference");

    return PathModel.closeLoops(results.flatMap((d) => PathModel.parse(d)));
  }

  private static reaches(contours: readonly PathContour[], trail: readonly Point[], radius: number): boolean
  {
    const bounds = PathModel.bounds(contours);

    if (bounds === null || trail.length === 0) {
      return false;
    }

    const xs = trail.map((point) => point.x);
    const ys = trail.map((point) => point.y);
    const overlapsX = Math.min(...xs) - radius <= bounds.x + bounds.width && Math.max(...xs) + radius >= bounds.x;
    const overlapsY = Math.min(...ys) - radius <= bounds.y + bounds.height && Math.max(...ys) + radius >= bounds.y;

    return overlapsX && overlapsY;
  }

  private static cutLine(node: SvgElement, trail: readonly Point[], radius: number): readonly PathContour[] | null
  {
    const width = GeometryNumber.read(EditPaint.read(node, "stroke-width"), 1);
    const reach = radius + width / 2;
    const pieces: PathContour[] = [];
    let touched = false;

    for (const contour of ShapePathConverter.contours(node)) {
      const points = PathFlattener.flatten(contour, ERASER_CONFIG.curveSamples, reach / 2);
      let run: Point[] = [];

      for (const point of points) {
        if (EraserOutline.distance(point, trail) > reach) {
          run.push(point);
          continue;
        }

        touched = true;
        EditEraser.keep(pieces, run, width);
        run = [];
      }

      if (run.length === points.length) {
        pieces.push(contour);
        continue;
      }

      EditEraser.keep(pieces, run, width);
    }

    return touched ? pieces : null;
  }

  private static keep(pieces: PathContour[], run: readonly Point[], width: number): void
  {
    const piece = PathSimplifier.fitPoints(run, Math.max(width * ERASER_CONFIG.refitShare, 0.05), false);

    if (piece !== null) {
      pieces.push(piece);
    }
  }
}
