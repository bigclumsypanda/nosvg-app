import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { KNOWN_ELEMENT_HINT_LIMIT } from "../Config/ParameterTargetRules";
import type { LocatedElement } from "../Interfaces/LocatedElement";
import { ParameterDeclarationError } from "./ParameterDeclarationError";

export class LayerElementLocator
{
  static locate(request: { readonly root: SvgElement; readonly layerId: string; readonly rootAliases: readonly string[] }, reference: string): LocatedElement
  {
    const { root, layerId } = request;

    if (reference === "self" || reference === layerId || request.rootAliases.includes(reference)) {
      return { id: layerId, node: root, isLayerRoot: true, ancestors: [] };
    }

    const chain = LayerElementLocator.chain(root, reference);
    const node = chain?.at(-1);

    if (chain === null || node === undefined) {
      throw new ParameterDeclarationError(`element '${reference}' is not in this layer; use a shape id from the svg (${LayerElementLocator.knownIds(root).join(", ")}) or "self"`);
    }

    return { id: reference, node, isLayerRoot: false, ancestors: chain.slice(0, -1) };
  }

  private static chain(element: SvgElement, id: string): SvgElement[] | null
  {
    if (SvgNavigation.getAttribute(element, "id") === id || SvgNavigation.getAttribute(element, "data-nosvg-id") === id) {
      return [element];
    }

    for (const child of element.children) {
      if (child.kind !== "element") {
        continue;
      }

      const found = LayerElementLocator.chain(child, id);

      if (found !== null) {
        return [element, ...found];
      }
    }

    return null;
  }

  private static knownIds(root: SvgElement): readonly string[]
  {
    const ids: string[] = [];
    const stack = [...root.children].reverse();

    while (stack.length > 0 && ids.length < KNOWN_ELEMENT_HINT_LIMIT) {
      const node = stack.pop();

      if (node === undefined || node.kind !== "element") {
        continue;
      }

      const id = SvgNavigation.getAttribute(node, "id");

      if (id !== undefined) {
        ids.push(id);
      }

      stack.push(...[...node.children].reverse());
    }

    return ids.length === 0 ? ["no shape has an id yet - add id attributes to the shapes"] : ids;
  }
}
