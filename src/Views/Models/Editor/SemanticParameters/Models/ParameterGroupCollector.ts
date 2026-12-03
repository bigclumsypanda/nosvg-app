import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";

import type { ParameterGroup } from "../Interfaces/ParameterGroup";

export class ParameterGroupCollector
{
  static collect(roots: readonly SemanticNode[]): readonly ParameterGroup[]
  {
    const groups: ParameterGroup[] = [];
    const rootIds = new Set(roots.map((root) => root.id));

    for (const node of ParameterGroupCollector.walk(roots)) {
      if (node.parameterIds.length > 0) {
        groups.push({ node, nested: !rootIds.has(node.id) });
      }
    }

    return groups;
  }

  static subtreeIds(roots: readonly SemanticNode[]): ReadonlySet<string>
  {
    return new Set(ParameterGroupCollector.walk(roots).map((node) => node.id));
  }

  static walk(roots: readonly SemanticNode[]): readonly SemanticNode[]
  {
    const nodes: SemanticNode[] = [];
    const stack = [...roots].reverse();

    for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
      nodes.push(node);
      stack.push(...[...node.children].reverse());
    }

    return nodes;
  }
}
