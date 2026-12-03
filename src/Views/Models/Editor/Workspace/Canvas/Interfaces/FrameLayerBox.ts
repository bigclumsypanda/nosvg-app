import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export interface FrameLayerBox
{
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly path: ChildPath;
  readonly paintPaths: readonly ChildPath[];
  readonly locked: boolean;
  readonly visible: boolean;
  readonly isGroup: boolean;
  readonly bounds: FrameRect;
}
