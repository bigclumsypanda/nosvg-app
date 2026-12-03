import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerEditSessionInput
{
  readonly layerId: string;
  readonly isNewLayer: boolean;
  readonly root: SvgElement;
  readonly base: Matrix2D;
  readonly takenIds: Iterable<string>;
}
