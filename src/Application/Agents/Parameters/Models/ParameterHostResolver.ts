import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { ParameterHost } from "../Interfaces/ParameterHost";

export class ParameterHostResolver
{
  static resolve(artwork: SvgTree, id: string): ParameterHost | null
  {
    const target = SvgNavigation.resolveTarget(artwork, id);

    if (target === undefined) {
      return null;
    }

    for (let depth = target.path.length; depth >= 0; depth -= 1) {
      const node = SvgNavigation.nodeAt(artwork, target.path.slice(0, depth));

      if (!SvgNavigation.isElement(node)) {
        continue;
      }

      const layerId = SvgNavigation.getAttribute(node, "data-nosvg-id");

      if (layerId !== undefined) {
        return { layerId, root: node, shapeId: layerId === id ? null : id };
      }
    }

    return null;
  }
}
