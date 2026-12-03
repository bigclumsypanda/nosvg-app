import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class SvgLayerNaming
{
  static layerName(element: SvgElement): string | undefined
  {
    return SvgLayerNaming.directChildText(element, "title") ?? undefined;
  }

  static layerDescription(element: SvgElement): string | undefined
  {
    return SvgLayerNaming.directChildText(element, "desc") ?? undefined;
  }

  private static directChildText(element: SvgElement, name: string): string | null
  {
    for (const child of element.children) {
      if (child.kind === "element" && child.name === name) {
        const text = SvgLayerNaming.textContent(child).trim();

        if (text.length > 0) {
          return text.slice(0, 256);
        }
      }
    }

    return null;
  }

  private static textContent(node: SvgNode): string
  {
    if (node.kind === "text") {
      return node.data;
    }

    if (node.kind === "comment") {
      return "";
    }

    return node.children.map((child) => SvgLayerNaming.textContent(child)).join("");
  }
}
