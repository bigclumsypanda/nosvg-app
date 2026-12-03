import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { INHERITED_PRESENTATION_ATTRIBUTES } from "../Config/InheritedPresentationAttributes";

export class InheritedAttributeOverrides
{
  static find(root: SvgElement, attribute: string): readonly string[]
  {
    if (!INHERITED_PRESENTATION_ATTRIBUTES.has(attribute)) {
      return [];
    }

    const found: string[] = [];
    const stack = [...root.children];

    while (stack.length > 0) {
      const node = stack.pop();

      if (node === undefined || node.kind !== "element") {
        continue;
      }

      if (InheritedAttributeOverrides.declares(node, attribute)) {
        found.push(InheritedAttributeOverrides.label(node));
      }

      stack.push(...node.children);
    }

    return found.reverse();
  }

  private static declares(node: SvgElement, attribute: string): boolean
  {
    return node.attrs.some(([name, value]) => name === attribute || (name === "style" && value.includes(`${attribute}:`)));
  }

  private static label(node: SvgElement): string
  {
    const id = node.attrs.find(([name]) => name === "id")?.[1];

    return id ?? `<${node.name}>`;
  }
}
