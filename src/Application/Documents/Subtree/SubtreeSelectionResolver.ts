import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { IndexedElement } from "../Interfaces/IndexedElement";
import type { PreparedSelection } from "../Interfaces/PreparedSelection";
import type { ResolvedLayer } from "../Interfaces/ResolvedLayer";
import type { SubtreeExtractionWarning } from "../Interfaces/SubtreeExtractionWarning";
import { SubtreeExtractionError } from "./SubtreeExtractionError";
import { SubtreeTreeWalker } from "./SubtreeTreeWalker";

export class SubtreeSelectionResolver
{
  static resolveSelection(tree: SvgTree, layerIds: readonly string[], warnings: SubtreeExtractionWarning[]): ResolvedLayer[]
  {
    const resolved: ResolvedLayer[] = [];
    const seen = new Set<string>();

    for (const id of layerIds) {
      if (!SvgNavigation.isManagedId(id)) {
        throw new SubtreeExtractionError("invalid_selection", `layer id '${id}' is not a normalized managed id`);
      }

      if (seen.has(id)) {
        continue;
      }

      seen.add(id);
      const target = SvgNavigation.findByManagedId(tree, id);

      if (target === undefined) {
        warnings.push({ code: "selection.missing", message: `selected layer '${id}' was not found` });
        throw new SubtreeExtractionError("invalid_selection", `selected layer '${id}' was not found`);
      }

      resolved.push({ id, node: target.node, path: target.path });
    }

    if (resolved.length === 0) {
      throw new SubtreeExtractionError("invalid_selection", "at least one layer id is required");
    }

    return (
      resolved
        .filter((candidate) => !resolved.some((ancestor) => ancestor !== candidate && SvgNavigation.isPathWithinOrEqual(ancestor.path, candidate.path)))
        .sort((left, right) => SubtreeSelectionResolver.comparePaths(left.path, right.path))
    );
  }

  static indexElements(tree: SvgTree, warnings: SubtreeExtractionWarning[]): ReadonlyMap<string, IndexedElement>
  {
    const index = new Map<string, IndexedElement>();

    SubtreeTreeWalker.visitElements(tree.root, [], (node, path) => {
      const id = SvgNavigation.getAttribute(node, "id");

      if (id === undefined) {
        return;
      }

      if (index.has(id)) {
        warnings.push({
          code: "reference.duplicate",
          message: `duplicate SVG id '${id}' uses the first occurrence for local references`,
        });

        return;
      }

      index.set(id, { node, path });
    });

    return index;
  }

  static prepareSelection(layer: ResolvedLayer): PreparedSelection
  {
    return {
      content: SubtreeTreeWalker.cloneElement(layer.node),
      sourceContent: SubtreeSelectionResolver.collectContentElements(layer.node),
    };
  }

  static collectElementIds(elements: ReadonlySet<SvgElement>): ReadonlySet<string>
  {
    const ids = new Set<string>();

    for (const element of elements) {
      const id = SvgNavigation.getAttribute(element, "id");

      if (id !== undefined) {
        ids.add(id);
      }
    }

    return ids;
  }

  static unionSets<T>(sets: readonly ReadonlySet<T>[]): ReadonlySet<T>
  {
    const union = new Set<T>();

    for (const set of sets) {
      for (const value of set) {
        union.add(value);
      }
    }

    return union;
  }

  static assertRevision(revision: number): void
  {
    if (!Number.isInteger(revision) || revision < 0) {
      throw new SubtreeExtractionError("invalid_revision", "source revision must be a non-negative integer");
    }
  }

  static assertPadding(padding: number): void
  {
    if (!Number.isFinite(padding) || padding < 0) {
      throw new RangeError("padding must be a finite non-negative number");
    }
  }

  static assertMaxBytes(maxBytes: number): void
  {
    if (!Number.isInteger(maxBytes) || maxBytes <= 0) {
      throw new RangeError("maxBytes must be a positive integer");
    }
  }

  private static comparePaths(left: readonly number[], right: readonly number[]): number
  {
    const sharedLength = Math.min(left.length, right.length);

    for (let index = 0; index < sharedLength; index += 1) {
      const difference = left[index]! - right[index]!;

      if (difference !== 0) {
        return difference;
      }
    }

    return left.length - right.length;
  }

  private static collectContentElements(root: SvgElement): ReadonlySet<SvgElement>
  {
    const elements = new Set<SvgElement>();

    SubtreeTreeWalker.visitElements(root, [], (node) => {
      elements.add(node);
    });

    return elements;
  }
}
