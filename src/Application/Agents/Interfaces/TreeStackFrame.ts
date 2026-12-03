import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";

export interface TreeStackFrame
{
  node: SemanticNode;
  depth: number;
  order: number;
  parentId: string | null;
}
