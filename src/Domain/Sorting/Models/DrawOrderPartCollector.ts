import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { DrawOrderItem } from "../Interfaces/DrawOrderItem";
import type { DrawOrderPart } from "../Interfaces/DrawOrderPart";

export class DrawOrderPartCollector
{
  static collect(sorted: readonly DrawOrderItem[], splitIds: ReadonlySet<string>): ReadonlyMap<string, readonly DrawOrderPart[]>
  {
    const parts = new Map<string, DrawOrderPart[]>();
    const previousIndex = new Map<string, number>();

    for (const [index, item] of sorted.entries()) {
      for (const link of item.chain) {
        const id = SvgNavigation.getAttribute(link.element, DATA_NOSVG_ID);

        if (id === undefined || !splitIds.has(id)) {
          continue;
        }

        const pieces = parts.get(id) ?? [];
        const last = pieces.at(-1);
        const continues = last !== undefined && previousIndex.get(id) === index - 1;

        if (continues) {
          pieces[pieces.length - 1] = { rank: index, paths: [...last.paths, item.path] };
        } else {
          pieces.push({ rank: index, paths: [item.path] });
        }

        parts.set(id, pieces);
        previousIndex.set(id, index);
      }
    }

    return parts;
  }
}
