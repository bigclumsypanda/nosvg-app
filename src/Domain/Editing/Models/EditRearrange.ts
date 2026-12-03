import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { DropPlacement } from "../Types/DropPlacement";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";
import { EditTreeMutation } from "./EditTreeMutation";

export class EditRearrange
{
  static drop(root: SvgElement, key: string, input: { readonly targetKey: string; readonly placement: DropPlacement; readonly base: Matrix2D }): SvgElement
  {
    const moving = EditTree.locate(root, key);
    const target = EditTree.locate(root, input.targetKey);

    if (moving === undefined || target === undefined || key === input.targetKey || EditTree.isAncestor(moving.path, target.path)) {
      return root;
    }

    if (input.placement === "inside") {
      return EditTree.isGroup(target.node) ? EditStructure.moveInto(root, key, { parentKey: input.targetKey, index: target.node.children.length, base: input.base }) : root;
    }

    const withoutMoving = EditTreeMutation.remove(root, moving.path);
    const targetAfter = EditTree.locate(withoutMoving, input.targetKey);

    if (targetAfter === undefined || targetAfter.path.length === 0) {
      return root;
    }

    const parentPath = targetAfter.path.slice(0, -1);
    const parent = parentPath.length === 0 ? withoutMoving : EditTree.descendants(withoutMoving).find((entry) => entry.path.join(".") === parentPath.join("."))?.node;
    const parentKey = parent === undefined ? undefined : EditTree.keyOf(parent);

    if (parentKey === undefined) {
      return root;
    }

    const targetIndex = EditTreeMutation.last(targetAfter.path);

    return EditStructure.moveInto(root, key, { parentKey, index: input.placement === "above" ? targetIndex + 1 : targetIndex, base: input.base });
  }
}
