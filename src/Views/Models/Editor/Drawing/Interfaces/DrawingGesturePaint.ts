import type { DrawingStroke } from "@/Domain/Drawing/Interfaces/DrawingStroke";
import type { SnapGuide } from "@/Domain/Editing/Interfaces/SnapGuide";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

export interface DrawingGesturePaint
{
  readonly live?: DrawingStroke;
  readonly outlines?: readonly { readonly d: string; readonly matrix: Matrix2D; readonly closed: boolean; readonly emphasis?: boolean }[];
  readonly marquee?: Rect;
  readonly trail?: { readonly points: readonly Point[]; readonly radius: number };
  readonly guides?: readonly SnapGuide[];
  readonly drag?: { readonly keys: readonly string[]; readonly matrix: Matrix2D };
}
