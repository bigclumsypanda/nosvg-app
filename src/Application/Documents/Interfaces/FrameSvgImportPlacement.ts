import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { FrameSvgImportPlan } from "./FrameSvgImportPlan";

export interface FrameSvgImportPlacement
{
  readonly artwork: SvgTree;
  readonly plan: FrameSvgImportPlan;
  readonly transform: string;
  readonly parentId: string;
  readonly index: number | null;
}
