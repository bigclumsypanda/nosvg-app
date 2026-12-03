import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { TextRun } from "@/Domain/Text/Interfaces/TextRun";

export interface TextRunGroup
{
  readonly node: SemanticNode;
  readonly runs: readonly TextRun[];
}
