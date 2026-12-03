import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export interface DrawOrderPart
{
  readonly rank: number;
  readonly paths: readonly ChildPath[];
}
