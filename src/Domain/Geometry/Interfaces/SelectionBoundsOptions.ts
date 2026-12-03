import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { BoundsOptions } from "./BoundsOptions";

export interface SelectionBoundsOptions extends BoundsOptions
{
  readonly paths: readonly ChildPath[];
}
