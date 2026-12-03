import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { LayerSubmitOptions } from "../Interfaces/LayerSubmitOptions";
import type { SemanticNode } from "../Interfaces/SemanticNode";
import type { ReparentValidationReason } from "../Types/ReparentValidationReason";
import { LayerLockedError } from "./LayerLockedError";
import { ReparentValidator } from "./ReparentValidator";
import { SemanticTreeProjector } from "./SemanticTreeProjector";

export class ReparentPlanner
{
  static plan(ids: readonly string[], newParentId: string | null, index: number | null | undefined, options: LayerSubmitOptions | undefined, current: DocumentState): DocumentOperation[]
  {
    const projected = SemanticTreeProjector.project(current);
    const validation = ReparentValidator.validate(projected, ids, newParentId);

    if (!validation.allowed) {
      throw new Error(`reparentLayers: ${ReparentPlanner.describeValidation(validation.reason, ids, newParentId)}`);
    }

    const destination = newParentId === null ? null : projected.byId.get(newParentId);
    const destinationNode = destination ?? null;

    if (newParentId !== null) {
      ReparentPlanner.assertMoveUnlocked(current, newParentId, options);
    }

    const orderedIds = [...ids].sort((leftId, rightId) => ReparentPlanner.comparePaths(projected.byId.get(leftId)!.path, projected.byId.get(rightId)!.path));

    for (const id of orderedIds) {
      ReparentPlanner.assertMoveUnlocked(current, id, options);
      const lockedDescendant = ReparentPlanner.findLockedInSubtree(projected.byId.get(id)!);

      if (lockedDescendant !== null && options?.bypassLock !== true) {
        throw new LayerLockedError(lockedDescendant);
      }
    }

    const destinationChildren = (destinationNode?.children ?? projected.roots).map((node) => node.id);
    const selectedIds = new Set(orderedIds);
    const remaining = destinationChildren.filter((id) => !selectedIds.has(id));
    const requestedIndex = Math.max(0, Math.min(index ?? destinationChildren.length, destinationChildren.length));

    const insertionIndex = destinationChildren
      .slice(0, requestedIndex)
      .filter((id) => !selectedIds.has(id)).length;

    const desiredOrder = [
      ...remaining.slice(0, insertionIndex),
      ...orderedIds,
      ...remaining.slice(insertionIndex),
    ];

    let simulated = current;
    const operations: DocumentOperation[] = [];

    for (const id of orderedIds) {
      const simulatedProjection = SemanticTreeProjector.project(simulated);
      const simulatedDestination = newParentId === null ? null : (simulatedProjection.byId.get(newParentId) ?? null);
      const destinationIds = (simulatedDestination?.children ?? simulatedProjection.roots).map((node) => node.id);
      const desiredIndex = desiredOrder.indexOf(id);
      const anchor = destinationIds.find((candidate) => desiredOrder.indexOf(candidate) > desiredIndex);
      const parentPath = simulatedDestination?.path ?? [];
      const parent = SvgNavigation.nodeAt(simulated.artwork, parentPath);

      if (parent.kind !== "element") {
        throw new Error("reparentLayers: destination parent is not an element");
      }

      const anchorNode = anchor === undefined ? undefined : simulatedProjection.byId.get(anchor);
      const rawIndex = anchorNode === undefined ? parent.children.length : (ReparentPlanner.directChildIndex(anchorNode.path, parentPath) ?? parent.children.length);

      const operation: DocumentOperation = {
        type: "reparent",
        targetId: id,
        newParentId,
        index: rawIndex,
      };

      operations.push(operation);
      simulated = OperationApplier.apply(simulated, operation);
    }

    return operations;
  }

  private static directChildIndex(path: readonly number[], parentPath: readonly number[]): number | undefined
  {
    return path.length > parentPath.length ? path[parentPath.length] : undefined;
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

  private static assertMoveUnlocked(state: DocumentState, id: string, options: LayerSubmitOptions | undefined): void
  {
    if (state.manifest.layers[id]?.locked === true && options?.bypassLock !== true) {
      throw new LayerLockedError(id);
    }
  }

  private static findLockedInSubtree(node: SemanticNode): string | null
  {
    const stack = [...node.children];

    while (stack.length > 0) {
      const current = stack.pop()!;

      if (current.locked) {
        return current.id;
      }

      stack.push(...current.children);
    }

    return null;
  }

  private static describeValidation(reason: Exclude<ReparentValidationReason, null>, sourceIds: readonly string[], parentId: string | null): string
  {
    switch (reason) {
      case "empty-selection":
        return "no layers were selected";

      case "duplicate-selection":
        return "ids must contain unique layers";

      case "missing-source":
        return `layer '${sourceIds[0] ?? "unknown"}' does not exist`;

      case "missing-parent":
        return `parent '${parentId}' does not exist`;

      case "parent-descendant-selection":
        return "parent and descendant cannot move together";

      case "cycle":
        return "cannot move a layer into itself or its descendant";

      case "not-a-container":
        return `parent '${parentId}' is a single shape, not a group; only group layers hold child layers`;
    }
  }
}
