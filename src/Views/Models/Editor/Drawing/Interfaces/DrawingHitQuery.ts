import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface DrawingHitQuery
{
  readonly root: SvgElement;
  readonly base: Matrix2D;
  readonly locked: ReadonlySet<string>;
  readonly tolerance: number;
}
