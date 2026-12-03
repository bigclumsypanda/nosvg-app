import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { ElementIdCollector } from "./ElementIdCollector";
import { SubtreeIdDuplicator } from "./SubtreeIdDuplicator";

export class SubtreeIdReconciler
{
  static reconcile(tree: SvgTree, node: SvgElement, oldNode?: SvgNode): SvgElement
  {
    const managedTaken = new Set(ElementIdCollector.collectAllManagedIds(tree));
    const allTaken = new Set(ElementIdCollector.collectAllElementIds(tree));

    if (oldNode !== undefined) {
      for (const id of ElementIdCollector.collectManagedIds(oldNode)) {
        managedTaken.delete(id);
      }

      for (const id of ElementIdCollector.collectElementIds(oldNode)) {
        allTaken.delete(id);
      }

      for (const id of ElementIdCollector.collectManagedIds(oldNode)) {
        allTaken.delete(id);
      }
    }

    // Reserve the root's minted id in both namespaces: models often reuse the layer id on a shape, and the sanitizer rejects duplicates.
    const reservedManaged = new Set<string>(managedTaken);
    const reservedPlain = new Set<string>(allTaken);
    const rootId = SvgNavigation.getAttribute(node, DATA_NOSVG_ID);

    if (rootId !== undefined && rootId.length > 0) {
      reservedManaged.add(rootId);
      reservedPlain.add(rootId);
    }

    const usedManaged = new Set<string>(reservedManaged);
    const usedPlain = new Set<string>(reservedPlain);
    const plainRenames = new Map<string, string>();
    let changed = false;

    const reconcileElement = (element: SvgElement, isRoot: boolean): SvgElement => {
      const attrs: Array<[string, string]> = [];

      for (const [name, value] of element.attrs) {
        if (!isRoot && name === DATA_NOSVG_ID) {
          const next = usedManaged.has(value) ? SubtreeIdReconciler.nextUnique(value, usedManaged) : value;

          if (next !== value) {
            changed = true;
          }

          usedManaged.add(next);
          attrs.push([name, next]);
          continue;
        }

        if (!isRoot && name === "id") {
          const next = usedPlain.has(value) ? SubtreeIdReconciler.nextUnique(value, usedPlain) : value;

          if (next !== value) {
            changed = true;

            if (!plainRenames.has(value)) {
              plainRenames.set(value, next);
            }
          }

          usedPlain.add(next);
          attrs.push([name, next]);
          continue;
        }

        attrs.push([name, value]);
      }

      const children = element.children.map((child) => child.kind === "element" ? reconcileElement(child, false) : child);

      return { kind: "element", name: element.name, attrs, children };
    };

    const reconciled = reconcileElement(node, true);

    if (!changed) {
      return node;
    }

    return plainRenames.size === 0 ? reconciled : SubtreeIdReconciler.rewriteReferences(reconciled, plainRenames);
  }

  private static rewriteReferences(element: SvgElement, renames: ReadonlyMap<string, string>): SvgElement
  {
    const attrs = element.attrs.map(([name, value]): [string, string] => {
      if (name === "id" || name === DATA_NOSVG_ID) {
        return [name, value];
      }

      return [name, SubtreeIdDuplicator.rewriteFragmentRefs(value, renames)];
    });

    const children = element.children.map((child) => child.kind === "element" ? SubtreeIdReconciler.rewriteReferences(child, renames) : child);

    return { kind: "element", name: element.name, attrs, children };
  }

  private static nextUnique(id: string, taken: Set<string>): string
  {
    let next = id;
    let suffix = 2;

    while (taken.has(next)) {
      next = `${id}-${suffix++}`;
    }

    taken.add(next);

    return next;
  }
}
