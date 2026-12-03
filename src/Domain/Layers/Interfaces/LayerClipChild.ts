import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export interface LayerClipChild
{
  readonly id: string;
  readonly path: ChildPath;
  readonly wrappers: Matrix2D;
}
