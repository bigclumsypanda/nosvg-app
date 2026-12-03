import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { INHERITED_PRESENTATION_PROPERTIES } from "../Config/SubtreeExtractionConfig";
import { XLINK_NAMESPACE } from "../Config/SvgNamespaces";
import type { SubtreeExtractionPolicy } from "../Types/SubtreeExtractionPolicy";
import { SubtreeNodeCompactor } from "./SubtreeNodeCompactor";
import { SubtreePresentationContext } from "./SubtreePresentationContext";
import { SubtreeTreeWalker } from "./SubtreeTreeWalker";
import { SubtreeViewBox } from "./SubtreeViewBox";

export class SubtreeStandaloneRootBuilder
{
  static create(sourceRoot: SvgElement, viewBox: ViewBox, nodes: readonly SvgElement[], policy: SubtreeExtractionPolicy): SvgElement
  {
    const attrs: Array<readonly [string, string]> = [
      ["xmlns", SvgNavigation.getAttribute(sourceRoot, "xmlns") ?? "http://www.w3.org/2000/svg"],
      ["viewBox", SubtreeViewBox.formatViewBox(viewBox)],
    ];

    if (nodes.some((node) => SubtreeStandaloneRootBuilder.containsXlinkReference(node))) {
      attrs.push(["xmlns:xlink", XLINK_NAMESPACE]);
    }

    const preserveAspectRatio = SvgNavigation.getAttribute(sourceRoot, "preserveAspectRatio");

    if (preserveAspectRatio !== undefined) {
      attrs.push(["preserveAspectRatio", preserveAspectRatio]);
    }

    for (const property of INHERITED_PRESENTATION_PROPERTIES) {
      const value = SubtreePresentationContext.presentationValue(sourceRoot, property);

      if (value !== undefined) {
        attrs.push([property, value]);
      }
    }

    const children: SvgNode[] = [...nodes];

    return {
      kind: "element",
      name: "svg",
      attrs,
      children: policy === "ai" ? SubtreeNodeCompactor.compactChildren(children) : children,
    };
  }

  private static containsXlinkReference(node: SvgElement): boolean
  {
    let found = false;

    SubtreeTreeWalker.visitElements(node, [], (element) => {
      if (element.attrs.some(([name]) => name === "xlink:href")) {
        found = true;
      }
    });

    return found;
  }
}
