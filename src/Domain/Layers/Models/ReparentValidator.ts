import type { SemanticNode } from "../Interfaces/SemanticNode";
import type { SemanticTree } from "../Interfaces/SemanticTree";
import type { ReparentValidation } from "../Types/ReparentValidation";

export class ReparentValidator
{
  static validate(tree: SemanticTree, sourceIds: readonly string[], parentId: string | null): ReparentValidation
  {
    if (sourceIds.length === 0) {
      return { allowed: false, reason: "empty-selection" };
    }

    if (new Set(sourceIds).size !== sourceIds.length) {
      return { allowed: false, reason: "duplicate-selection" };
    }

    const sourceNodes = sourceIds.map((id) => tree.byId.get(id));

    if (sourceNodes.some((node) => node === undefined)) {
      return { allowed: false, reason: "missing-source" };
    }

    const parent = parentId === null ? null : tree.byId.get(parentId);

    if (parentId !== null && parent === undefined) {
      return { allowed: false, reason: "missing-parent" };
    }

    if (parent !== null && parent !== undefined && !parent.container) {
      return { allowed: false, reason: "not-a-container" };
    }

    const resolvedSources = sourceNodes as readonly SemanticNode[];

    for (const source of resolvedSources) {
      for (const other of resolvedSources) {
        if (source.id !== other.id && ReparentValidator.isPathWithin(source.path, other.path)) {
          return { allowed: false, reason: "parent-descendant-selection" };
        }
      }

      if (parent !== null && parent !== undefined && ReparentValidator.isPathWithin(source.path, parent.path)) {
        return { allowed: false, reason: "cycle" };
      }
    }

    return { allowed: true, reason: null };
  }

  private static isPathWithin(ancestor: readonly number[], candidate: readonly number[]): boolean
  {
    return (
      ancestor.length <= candidate.length
      && ancestor.every((segment, index) => segment === candidate[index])
    );
  }
}
