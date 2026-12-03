import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export interface LayerVisibleWalk
{
  readonly artwork: SvgTree;
  readonly node: SvgElement;
  readonly path: ChildPath;
  readonly clip: Rect | null | undefined;
  readonly window: Rect | null;
}
