import { SubtreeDependencyCollector } from "@/Application/Documents/Subtree/SubtreeDependencyCollector";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export class DocumentReadCompactSvg
{
  static compact(artwork: string): string
  {
    const tree = SvgTreeParser.parse(artwork);

    return SvgSerializer.serialize({ root: DocumentReadCompactSvg.strip(tree.root), trailing: "" });
  }

  static fragment(tree: SvgTree, layerId: string): string | null
  {
    const target = SvgNavigation.findByManagedId(tree, layerId);

    return target === undefined ? null : SvgSerializer.toXml(DocumentReadCompactSvg.strip(target.node));
  }

  static element(node: SvgElement): string
  {
    return SvgSerializer.toXml(DocumentReadCompactSvg.strip(node));
  }

  static externalReferences(tree: SvgTree, layerId: string): string
  {
    const target = SvgNavigation.findByManagedId(tree, layerId);

    if (target === undefined) {
      return "";
    }

    const layerTree = { root: target.node, trailing: "" };

    return SubtreeDependencyCollector.localReferenceIds(target.node)
      .filter((id) => SvgNavigation.findBySvgId(layerTree, id) === undefined)
      .map((id) => SvgNavigation.findBySvgId(tree, id)?.node)
      .filter((node) => node !== undefined)
      .map((node) => SvgSerializer.toXml(DocumentReadCompactSvg.strip(node)))
      .join("");
  }

  private static strip(element: SvgElement): SvgElement
  {
    return {
      ...element,
      children: element.children
        .filter((child) => child.kind !== "comment")
        .filter((child) => child.kind !== "text" || !/^\s*$/.test(child.data))
        .map((child) => (child.kind === "element" ? DocumentReadCompactSvg.strip(child) : child)),
    };
  }
}
