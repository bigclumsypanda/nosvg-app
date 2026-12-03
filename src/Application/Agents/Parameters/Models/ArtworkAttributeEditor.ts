import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { ArtworkAttributeEdit } from "../Interfaces/ArtworkAttributeEdit";

export class ArtworkAttributeEditor
{
  static apply(root: SvgElement, edits: readonly ArtworkAttributeEdit[]): SvgElement
  {
    let tree = { root, trailing: "" };

    for (const edit of edits) {
      const target = SvgNavigation.resolveTarget(tree, edit.element);

      if (target !== undefined) {
        tree = SvgMutations.setAttribute(tree, target.path, edit.attribute, edit.value);
      }
    }

    return tree.root;
  }
}
