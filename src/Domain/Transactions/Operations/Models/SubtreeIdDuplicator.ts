import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { ElementIdCollector } from "./ElementIdCollector";

export class SubtreeIdDuplicator
{
  static uniqueIdInTree(tree: SvgTree, base: string): string
  {
    const taken = new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]);

    if (!taken.has(base)) {
      return base;
    }

    for (let suffix = 2;; suffix++) {
      const candidate = `${base}-${suffix}`;

      if (!taken.has(candidate)) {
        return candidate;
      }
    }
  }

  static duplicate(tree: SvgTree, path: ChildPath, newRootId: string): { node: SvgElement; renames: Map<string, string> }
  {
    const source = SvgNavigation.nodeAt(tree, path);

    if (source.kind !== "element") {
      throw new Error(`duplicate: path ${path.join(".")} is not an element`);
    }

    const renames = new Map<string, string>();
    const rootManaged = SvgNavigation.getAttribute(source, DATA_NOSVG_ID);

    if (rootManaged !== undefined) {
      renames.set(rootManaged, newRootId);
    }

    const taken = new Set(ElementIdCollector.collectAllElementIds(tree));
    taken.add(newRootId);
    const idsInside = new Set([...ElementIdCollector.collectElementIds(source), ...ElementIdCollector.collectManagedIds(source)]);

    for (const id of idsInside) {
      if (id === rootManaged || renames.has(id)) {
        continue;
      }

      let next = SubtreeIdDuplicator.uniqueIdInTree(tree, id);
      let suffix = 2;

      while (taken.has(next)) {
        next = `${id}-${suffix++}`;
      }

      taken.add(next);
      renames.set(id, next);
    }

    return { node: SubtreeIdDuplicator.cloneElement(source, renames), renames };
  }

  static adopt(tree: SvgTree, node: SvgElement): { node: SvgElement; renames: Map<string, string> }
  {
    const treeIds = new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]);
    const idsInside = [...new Set([...ElementIdCollector.collectElementIds(node), ...ElementIdCollector.collectManagedIds(node)])];
    const taken = new Set([...treeIds, ...idsInside]);
    const renames = new Map<string, string>();

    for (const id of idsInside) {
      if (!treeIds.has(id)) {
        continue;
      }

      let suffix = 2;
      let next = `${id}-${suffix}`;

      while (taken.has(next)) {
        suffix += 1;
        next = `${id}-${suffix}`;
      }

      taken.add(next);
      renames.set(id, next);
    }

    return { node: SubtreeIdDuplicator.cloneElement(node, renames), renames };
  }

  static clone(node: SvgNode, renames: ReadonlyMap<string, string>): SvgNode
  {
    if (node.kind !== "element") {
      return node;
    }

    return SubtreeIdDuplicator.cloneElement(node, renames);
  }

  static cloneElement(node: SvgElement, renames: ReadonlyMap<string, string>): SvgElement
  {
    const attrs = node.attrs.map(([name, value]): [string, string] => {
      if (name === "id" || name === DATA_NOSVG_ID) {
        return [name, renames.get(value) ?? value];
      }

      return [name, SubtreeIdDuplicator.rewriteFragmentRefs(value, renames)];
    });

    return {
      kind: "element",
      name: node.name,
      attrs,
      children: node.children.map((child) => SubtreeIdDuplicator.clone(child, renames)),
    };
  }

  static rewriteFragmentRefs(value: string, renames: ReadonlyMap<string, string>): string
  {
    const ordered = [...renames.entries()].sort((a, b) => b[0].length - a[0].length);
    let out = value;

    for (const [old, next] of ordered) {
      const pattern = new RegExp(`#${SubtreeIdDuplicator.escapeRegExp(old)}(?![A-Za-z0-9._:-])`, "g");
      out = out.replace(pattern, `#${next}`);
    }

    return out;
  }

  private static escapeRegExp(value: string): string
  {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
