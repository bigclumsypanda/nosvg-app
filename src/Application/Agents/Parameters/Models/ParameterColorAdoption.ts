import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { LayerShapeChange } from "../../Types/LayerShapeChange";

export class ParameterColorAdoption
{
  private static readonly paints = ["fill", "stroke"] as const;

  static adopt(layer: SvgElement, parameters: readonly ParameterDef[], changes: readonly LayerShapeChange[]): { readonly parameters: readonly ParameterDef[]; readonly bound: readonly string[] } | null
  {
    const tree = { root: layer, trailing: "" };
    const next = parameters.map((parameter) => ({ ...parameter, bindings: [...parameter.bindings] }));
    const bound: string[] = [];

    for (const id of ParameterColorAdoption.drawnIds(changes)) {
      const found = SvgNavigation.findBySvgId(tree, id);

      for (const element of found === undefined ? [] : ParameterColorAdoption.withDescendants(found.node)) {
        const elementId = SvgNavigation.getAttribute(element, "id");

        for (const attribute of elementId === undefined ? [] : ParameterColorAdoption.paints) {
          const color = ParameterColorAdoption.hex(SvgNavigation.getAttribute(element, attribute));
          const taken = next.some((parameter) => parameter.bindings.some((binding) => binding.element === elementId && binding.attribute === attribute));
          const control = color === null || taken ? undefined : next.find((parameter) => parameter.kind === "color" && ParameterColorAdoption.hex(parameter.current ?? parameter.default) === color);

          if (control !== undefined && elementId !== undefined) {
            control.bindings.push({ kind: "attribute", element: elementId, attribute });
            bound.push(`${elementId} ${attribute} → ${control.id}`);
          }
        }
      }
    }

    return bound.length === 0 ? null : { parameters: next, bound };
  }

  static warning(bound: readonly string[]): { readonly code: string; readonly message: string }
  {
    return { code: "colors_bound", message: `drawn in a control's color, now bound to it so they follow it: ${bound.join("; ")}` };
  }

  private static drawnIds(changes: readonly LayerShapeChange[]): readonly string[]
  {
    return changes.flatMap((change) => {
      if (change.action === "replace") {
        return [change.id];
      }

      if (change.action !== "insert") {
        return [];
      }

      try {
        const node = SvgTreeParser.parseFragment(change.svg);
        const id = node.kind === "element" ? SvgNavigation.getAttribute(node, "id") : undefined;

        return id === undefined ? [] : [id];
      } catch {
        return [];
      }
    });
  }

  private static withDescendants(element: SvgElement): readonly SvgElement[]
  {
    return [element, ...element.children.flatMap((child) => child.kind === "element" ? ParameterColorAdoption.withDescendants(child) : [])];
  }

  private static hex(value: unknown): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    const color = value.trim().toLowerCase();

    if (/^#[0-9a-f]{3}$/.test(color)) {
      return `#${[...color.slice(1)].map((digit) => digit + digit).join("")}`;
    }

    return /^#[0-9a-f]{6}$/.test(color) ? color : null;
  }
}
