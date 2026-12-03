import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class DocumentReadStyleHints
{
  static collectDistinctFills(tree: SvgTree, max: number): string[]
  {
    const values = new Set<string>();

    const visit = (element: SvgElement): void => {
      if (values.size >= max) {
        return;
      }

      for (const [name, value] of element.attrs) {
        if (name === "fill" && value.trim().length > 0) {
          values.add(value.trim());
        }

        if (values.size >= max) {
          return;
        }
      }

      const style = SvgNavigation.getAttribute(element, "style");

      if (style !== undefined) {
        for (const declaration of style.split(";")) {
          const separator = declaration.indexOf(":");

          if (separator <= 0) {
            continue;
          }

          if (declaration.slice(0, separator).trim() === "fill") {
            const value = declaration.slice(separator + 1).trim();

            if (value.length > 0) {
              values.add(value);
            }
          }

          if (values.size >= max) {
            return;
          }
        }
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          visit(child);

          if (values.size >= max) {
            return;
          }
        }
      }
    };

    visit(tree.root);

    return [...values].sort().slice(0, max);
  }
}
