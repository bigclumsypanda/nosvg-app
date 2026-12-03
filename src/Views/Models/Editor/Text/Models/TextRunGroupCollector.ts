import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { TextRunLocator } from "@/Domain/Text/Models/TextRunLocator";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import { ParameterGroupCollector } from "../../SemanticParameters/Models/ParameterGroupCollector";
import type { TextRunGroup } from "../Interfaces/TextRunGroup";

export class TextRunGroupCollector
{
  static collect(artwork: SvgTree, roots: readonly SemanticNode[]): readonly TextRunGroup[]
  {
    return ParameterGroupCollector.walk(roots)
      .map((node) => ({ node, runs: TextRunLocator.ownedBy(artwork, node.id) }))
      .filter((group) => group.runs.length > 0);
  }
}
