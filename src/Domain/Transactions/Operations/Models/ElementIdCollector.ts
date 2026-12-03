import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class ElementIdCollector
{
  static collectManagedIds(node: SvgNode): string[]
  {
    return ElementIdCollector.collect(node, DATA_NOSVG_ID);
  }

  static collectElementIds(node: SvgNode): string[]
  {
    return ElementIdCollector.collect(node, "id");
  }

  static collectAllManagedIds(tree: SvgTree): string[]
  {
    return ElementIdCollector.collectManagedIds(tree.root);
  }

  static collectAllElementIds(tree: SvgTree): string[]
  {
    return ElementIdCollector.collectElementIds(tree.root);
  }

  private static collect(node: SvgNode, attribute: string): string[]
  {
    const ids: string[] = [];

    const visit = (current: SvgNode): void => {
      if (current.kind !== "element") {
        return;
      }

      const id = SvgNavigation.getAttribute(current, attribute);

      if (id !== undefined && id.length > 0 && !ids.includes(id)) {
        ids.push(id);
      }

      for (const child of current.children) {
        visit(child);
      }
    };

    visit(node);

    return ids;
  }
}
