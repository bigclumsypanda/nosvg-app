import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { TEXT_RUN_ID_SUFFIX } from "../Config/TextRunIds";

export class TextRunIdStamper
{
  static stamp(artwork: SvgTree, layer: SvgElement): SvgElement | null
  {
    const taken = new Set([...ElementIdCollector.collectAllElementIds(artwork), ...ElementIdCollector.collectAllManagedIds(artwork)]);
    const base = SvgNavigation.getAttribute(layer, "id") ?? SvgNavigation.getAttribute(layer, "data-nosvg-id") ?? "layer";
    let stamped = false;

    const visit = (element: SvgElement): SvgElement => {
      const children = element.children.map((child) => child.kind === "element" ? visit(child) : child);
      const needsId = element.name === "text" && SvgNavigation.getAttribute(element, "id") === undefined;

      if (!needsId) {
        return { ...element, children };
      }

      stamped = true;
      const id = TextRunIdStamper.nextId(`${base}${TEXT_RUN_ID_SUFFIX}`, taken);

      return { ...element, attrs: [...element.attrs, ["id", id] as const], children };
    };

    const next = visit(layer);

    return stamped ? next : null;
  }

  private static nextId(base: string, taken: Set<string>): string
  {
    let candidate = base;

    for (let suffix = 2; taken.has(candidate); suffix++) {
      candidate = `${base}-${suffix}`;
    }

    taken.add(candidate);

    return candidate;
  }
}
