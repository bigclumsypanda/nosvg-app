import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { StyleDeclarationEditor } from "@/Domain/Transactions/SvgTree/Models/StyleDeclarationEditor";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export class EditPaint
{
  static read(node: SvgElement, property: string): string | undefined
  {
    const styled = StyleDeclarationEditor.read(SvgNavigation.getAttribute(node, "style"), property);

    return styled ?? SvgNavigation.getAttribute(node, property);
  }

  static inherited(root: SvgElement, path: ChildPath, property: string): string | undefined
  {
    let node: SvgElement = root;
    let value = EditPaint.read(root, property);

    for (const index of path) {
      const child = node.children[index];

      if (child === undefined || child.kind !== "element") {
        break;
      }

      node = child;
      value = EditPaint.read(node, property) ?? value;
    }

    return value;
  }

  static write(node: SvgElement, property: string, value: string | null): SvgElement
  {
    const style = SvgNavigation.getAttribute(node, "style");
    const inStyle = StyleDeclarationEditor.read(style, property) !== undefined;
    const classed = SvgNavigation.getAttribute(node, "class") !== undefined;
    const withoutAttribute = node.attrs.filter(([name]) => name !== property);

    if (value === null) {
      return EditPaint.withStyle({ ...node, attrs: withoutAttribute }, StyleDeclarationEditor.remove(style, property));
    }

    if (inStyle || classed) {
      return EditPaint.withStyle({ ...node, attrs: withoutAttribute }, StyleDeclarationEditor.update(style, property, value));
    }

    return { ...node, attrs: [...withoutAttribute, [property, value]] };
  }

  private static withStyle(node: SvgElement, style: string | undefined): SvgElement
  {
    const attrs = node.attrs.filter(([name]) => name !== "style");

    return { ...node, attrs: style === undefined || style.trim().length === 0 ? attrs : [...attrs, ["style", style]] };
  }
}
