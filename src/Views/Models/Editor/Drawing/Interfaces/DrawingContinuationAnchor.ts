import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface DrawingContinuationAnchor
{
  readonly key: string;
  readonly contours: readonly PathContour[];
  readonly contour: number;
  readonly atStart: boolean;
  readonly point: Point;
  readonly otherEnd: Point;
  readonly toFrame: Matrix2D;
}
