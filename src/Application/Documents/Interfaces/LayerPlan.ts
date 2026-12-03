import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { LayerCandidate } from "./LayerCandidate";

export interface LayerPlan
{
  readonly tree: SvgTree;
  readonly candidates: readonly LayerCandidate[];
  readonly coarseGrouping: boolean;
}
