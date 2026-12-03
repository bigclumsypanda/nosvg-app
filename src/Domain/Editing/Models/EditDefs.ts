import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class EditDefs
{
  static ensure(root: SvgElement, definition: SvgElement): SvgElement
  {
    const id = SvgNavigation.getAttribute(definition, "id");
    const index = root.children.findIndex((child) => child.kind === "element" && child.name === "defs");
    const defs = index === -1 ? undefined : root.children[index];

    if (defs === undefined || defs.kind !== "element") {
      const created: SvgElement = { kind: "element", name: "defs", attrs: [], children: [definition] };

      return { ...root, children: [created, ...root.children] };
    }

    if (id !== undefined && defs.children.some((child) => child.kind === "element" && SvgNavigation.getAttribute(child, "id") === id)) {
      return root;
    }

    const updated: SvgElement = { ...defs, children: [...defs.children, definition] };

    return { ...root, children: root.children.map((child, position) => (position === index ? updated : child)) };
  }
}
