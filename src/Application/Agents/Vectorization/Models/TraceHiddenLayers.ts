import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class TraceHiddenLayers
{
  static hiddenAt(artwork: SvgTree, layerId: string): string | null
  {
    const target = SvgNavigation.resolveTarget(artwork, layerId);

    if (target === undefined) {
      return null;
    }

    let node: SvgElement = artwork.root;

    for (const index of target.path) {
      const child = node.children[index];

      if (child?.kind !== "element") {
        return null;
      }

      node = child;

      const hidden = SvgNavigation.getAttribute(node, "display") === "none" || SvgNavigation.getAttribute(node, "visibility") === "hidden";
      const id = SvgNavigation.getAttribute(node, DATA_NOSVG_ID);

      if (hidden && id !== undefined) {
        return id;
      }
    }

    return null;
  }
}
