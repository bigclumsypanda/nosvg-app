import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { FRAME_SVG_IMPORT_CONFIG } from "../Config/FrameSvgImportConfig";

export class FrameSvgFragmentBuilder
{
  static build(input: { readonly root: SvgElement; readonly rootId: string; readonly transform: string }): SvgElement
  {
    const attrs: [string, string][] = [[DATA_NOSVG_ID, input.rootId], ["id", input.rootId]];
    const transform = FrameSvgFragmentBuilder.composeTransform(input.transform, SvgNavigation.getAttribute(input.root, "transform"));

    for (const [name, value] of input.root.attrs) {
      if (FRAME_SVG_IMPORT_CONFIG.inheritedRootAttributes.has(name)) {
        attrs.push([name, value]);
      }
    }

    if (transform.length > 0) {
      attrs.push(["transform", transform]);
    }

    return {
      kind: "element",
      name: "g",
      attrs,
      children: input.root.children.flatMap((child) => FrameSvgFragmentBuilder.unwrapBase(child)).map((child) => FrameSvgFragmentBuilder.withPlainHref(child)),
    };
  }

  // Rewrite xlink:href to href: the source root's xmlns:xlink is dropped and an unbound prefix makes the artwork unparseable.
  private static withPlainHref(node: SvgNode): SvgNode
  {
    if (node.kind !== "element") {
      return node;
    }

    const hasHref = node.attrs.some(([name]) => name === "href");

    const attrs = node.attrs
      .filter(([name]) => !(name === "xlink:href" && hasHref))
      .map(([name, value]): readonly [string, string] => name === "xlink:href" ? ["href", value] : [name, value]);

    return { ...node, attrs, children: node.children.map((child) => FrameSvgFragmentBuilder.withPlainHref(child)) };
  }

  private static composeTransform(placement: string, rootTransform: string | undefined): string
  {
    return [placement, rootTransform ?? ""].filter((part) => part.trim().length > 0).join(" ");
  }

  private static unwrapBase(child: SvgNode): readonly SvgNode[]
  {
    if (child.kind !== "element" || SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== BASE_LAYER_ID) {
      return [child];
    }

    return child.children;
  }
}
