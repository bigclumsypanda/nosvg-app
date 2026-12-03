import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";

export interface DrawingNodeTarget
{
  readonly key: string;
  readonly contours: readonly PathContour[];
  readonly toFrame: Matrix2D;
}
