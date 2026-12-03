import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export interface TransformSelectionTarget
{
  readonly id: string;
  readonly path: ChildPath;
  readonly locked: boolean;
}
