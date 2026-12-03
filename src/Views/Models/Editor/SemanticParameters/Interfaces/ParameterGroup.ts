import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";

export interface ParameterGroup
{
  readonly node: SemanticNode;
  readonly nested: boolean;
}
