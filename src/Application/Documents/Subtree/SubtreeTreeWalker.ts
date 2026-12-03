import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class SubtreeTreeWalker
{
  static cloneNode(node: SvgNode): SvgNode
  {
    if (node.kind !== "element") {
      return { ...node };
    }

    return SubtreeTreeWalker.cloneElement(node);
  }

  static cloneElement(node: SvgElement): SvgElement
  {
    return {
      ...node,
      attrs: node.attrs.map(([name, value]) => [name, value] as const),
      children: node.children.map((child) => SubtreeTreeWalker.cloneNode(child)),
    };
  }

  static visitElements(root: SvgElement, path: ChildPath, visitor: (element: SvgElement, path: ChildPath) => void): void
  {
    visitor(root, path);

    for (let index = 0; index < root.children.length; index += 1) {
      const child = root.children[index];

      if (child?.kind === "element") {
        SubtreeTreeWalker.visitElements(child, [...path, index], visitor);
      }
    }
  }
}
