import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { LAYER_ID_SLUG_LIMIT, LAYER_NAME_LIMIT } from "../Config/LayerDefaults";

export class LayerIdFactory
{
  static truncateName(name: string): string
  {
    return Array.from(name).slice(0, LAYER_NAME_LIMIT).join("");
  }

  static forceRootManagedId(node: SvgNode, id: string): SvgElement
  {
    if (node.kind !== "element") {
      throw new Error("the layer root must be an element");
    }

    let hasManaged = false;
    let hasPlain = false;

    const attrs = node.attrs.map(([name, value]): [string, string] => {
      if (name === DATA_NOSVG_ID) {
        hasManaged = true;

        return [name, id];
      }

      if (name === "id") {
        hasPlain = true;

        return [name, id];
      }

      return [name, value];
    });

    const out = [...attrs];

    if (!hasManaged) {
      out.push([DATA_NOSVG_ID, id]);
    }

    if (!hasPlain) {
      out.push(["id", id]);
    }

    return { kind: "element", name: node.name, attrs: out, children: node.children };
  }

  static slug(name: string): string
  {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, LAYER_ID_SLUG_LIMIT);

    return /^[a-z0-9]/.test(base) ? base : "layer";
  }
}
