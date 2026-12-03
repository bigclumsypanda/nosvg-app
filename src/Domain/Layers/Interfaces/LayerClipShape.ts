import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerClipShape
{
  readonly element: SvgElement;
  readonly placement: Matrix2D;
}
