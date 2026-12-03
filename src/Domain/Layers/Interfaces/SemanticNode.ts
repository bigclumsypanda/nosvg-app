import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { LayerSummary } from "./LayerSummary";

export interface SemanticNode
{
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly description?: string;
  readonly tags: readonly string[];
  readonly locked: boolean;
  readonly visible: boolean;
  readonly path: ChildPath;
  readonly children: readonly SemanticNode[];
  readonly container: boolean;
  readonly parameterIds: readonly string[];
  readonly metadataMissing: boolean;
  readonly summary: LayerSummary;
}
