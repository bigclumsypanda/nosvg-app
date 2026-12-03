import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { OperationError } from "./OperationError";

export class OperationTargets
{
  static resolveParentPath(tree: SvgTree, parentId: string | null): ChildPath
  {
    if (parentId === null) {
      return [];
    }

    return OperationTargets.requirePath(tree, parentId, {
      type: "add_subtree",
      parentId,
      index: null,
      subtreeXml: "",
    });
  }

  static requirePath(tree: SvgTree, id: string, op: DocumentOperation): ChildPath
  {
    const resolved = SvgNavigation.resolveTarget(tree, id);

    if (resolved === undefined) {
      throw new OperationError(`${op.type}: '${id}' not found`, op);
    }

    return resolved.path;
  }

  static rejectSelfMove(sourcePath: ChildPath, toParentPath: ChildPath, op: DocumentOperation): void
  {
    if (SvgNavigation.isPathWithinOrEqual(sourcePath, toParentPath)) {
      throw new OperationError(`${op.type}: cannot move a node into itself or its own descendant`, op);
    }
  }

  static assertUniqueManagedIds(artwork: SvgTree, op: DocumentOperation): void
  {
    const duplicate = SvgNavigation.findDuplicateManagedId(artwork.root);

    if (duplicate !== null) {
      throw new OperationError(`${op.type}: duplicate data-nosvg-id '${duplicate}' is not allowed`, op);
    }
  }
}
