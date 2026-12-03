import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerClipRegion
{
  readonly shapes: readonly { readonly element: SvgElement; readonly matrix: Matrix2D }[];
}
