import type { SemanticNode } from "./SemanticNode";

export interface SemanticTree
{
  readonly roots: readonly SemanticNode[];
  readonly byId: ReadonlyMap<string, SemanticNode>;
}
