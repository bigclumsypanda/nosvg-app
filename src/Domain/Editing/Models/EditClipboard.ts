import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { EditCloner } from "./EditCloner";
import type { EditIdAllocator } from "./EditIdAllocator";
import { EditMatrices } from "./EditMatrices";
import { EditStructure } from "./EditStructure";
import { EditTree } from "./EditTree";

export class EditClipboard
{
  static copy(root: SvgElement, keys: readonly string[], base: Matrix2D): readonly SvgElement[]
  {
    return EditStructure.located(root, EditTree.topmost(root, keys)).map((entry) => {
      const toFrame = AffineMatrix.multiply(EditMatrices.parentToFrame(root, entry.path, base), EditMatrices.own(entry.node));

      return EditStructure.withTransform(EditTree.strip(entry.node), toFrame);
    });
  }

  static paste(
    root: SvgElement,
    items: readonly SvgElement[],
    input: { readonly base: Matrix2D; readonly ids: EditIdAllocator; readonly nextKey: () => string },
  ): { readonly root: SvgElement; readonly keys: readonly string[] }
  {
    let current = root;
    const keys: string[] = [];

    for (const item of items) {
      const placed = EditStructure.place(current, EditCloner.clone(item, input), { base: input.base, nextKey: input.nextKey, definitions: [] });
      current = placed.root;
      keys.push(placed.key);
    }

    return { root: current, keys };
  }
}
