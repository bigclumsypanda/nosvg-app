import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import type { DrawOrderLink } from "./DrawOrderLink";
import type { SortingKey } from "./SortingKey";

export interface DrawOrderItem
{
  readonly node: SvgNode;
  readonly path: ChildPath;
  readonly chain: readonly DrawOrderLink[];
  readonly key: SortingKey;
}
