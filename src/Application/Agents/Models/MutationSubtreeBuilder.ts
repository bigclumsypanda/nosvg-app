import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class MutationSubtreeBuilder
{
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

  static forceFragmentRootId(svg: string, id: string, operation: string): SvgElement
  {
    try {
      const fragment = MutationSubtreeBuilder.normalizeFragmentRoot(SvgTreeParser.parseFragment(svg));

      return MutationSubtreeBuilder.forceRootManagedId(fragment, id);
    } catch {
      throw new Error(`${operation}: svg is not a well-formed SVG fragment`);
    }
  }

  static fragmentRootIds(svg: string): readonly string[]
  {
    let root: SvgNode;

    try {
      root = SvgTreeParser.parseFragment(svg);
    } catch {
      return [];
    }

    if (root.kind !== "element") {
      return [];
    }

    return root.attrs.filter(([name]) => name === "id" || name === DATA_NOSVG_ID).map(([, value]) => value);
  }

  private static normalizeFragmentRoot(node: SvgNode): SvgNode
  {
    if (node.kind !== "element" || node.name !== "svg") {
      return node;
    }

    const elements = node.children.filter((child) => child.kind === "element");
    const onlyText = node.children.every((child) => child.kind !== "text" || child.data.trim() === "");

    if (elements.length === 1 && onlyText && elements[0]?.name === "g") {
      return elements[0];
    }

    return { kind: "element", name: "g", attrs: [], children: node.children };
  }
}
