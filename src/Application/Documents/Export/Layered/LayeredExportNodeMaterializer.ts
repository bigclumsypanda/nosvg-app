import type { LayeredDecomposedNode } from "@/Application/Documents/Interfaces/LayeredExportDecomposition";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportWarning } from "@/Application/Documents/Interfaces/LayeredExportWarning";
import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { LayeredExportFragmentBuilder } from "./LayeredExportFragmentBuilder";

export class LayeredExportNodeMaterializer
{
  static materializeRoots(input: {
    readonly nodes: readonly LayeredDecomposedNode[];
    readonly tree: SvgTree;
    readonly viewBox: ViewBox;
    readonly idIndex: ReadonlyMap<string, { readonly node: SvgElement; readonly path: ChildPath }>;
    readonly warnings: LayeredExportWarning[];
  }): LayeredExportNode[]
  {
    return input.nodes.map((node) => LayeredExportNodeMaterializer.materialize(node, input.tree, input.viewBox, input.idIndex, input.warnings));
  }

  static countRasters(nodes: readonly LayeredExportNode[]): number
  {
    let count = 0;

    for (const node of nodes) {
      if (node.kind === "raster") {
        count += node.empty ? 0 : 1;

        continue;
      }

      count += LayeredExportNodeMaterializer.countRasters(node.children);
    }

    return count;
  }

  private static materialize(
    node: LayeredDecomposedNode,
    tree: SvgTree,
    viewBox: ViewBox,
    idIndex: ReadonlyMap<string, { readonly node: SvgElement; readonly path: ChildPath }>,
    warnings: LayeredExportWarning[],
  ): LayeredExportNode
  {
    if (node.kind === "group") {
      return {
        kind: "group",
        sourceLayerId: node.sourceLayerId,
        name: node.name,
        visible: node.visible,
        locked: node.locked,
        children: node.children.map((child) => LayeredExportNodeMaterializer.materialize(child, tree, viewBox, idIndex, warnings)),
      };
    }

    if (node.empty) {
      return {
        kind: "raster",
        sourceLayerId: node.sourceLayerId,
        name: node.name,
        visible: node.visible,
        locked: node.locked,
        fragmentSvg: "",
        empty: true,
        fragmentIndex: node.fragmentIndex,
      };
    }

    const fragmentWarnings: SubtreeExtractionWarning[] = [];

    const fragmentSvg = LayeredExportFragmentBuilder.buildFragment({
      tree,
      targetPath: node.targetPath,
      keepPaths: node.keepPaths,
      sharedViewBox: viewBox,
      idIndex,
      neutralizeVisibility: !node.visible,
      neutralizePaths: node.neutralizePaths,
      warnings: fragmentWarnings,
    });

    for (const warning of fragmentWarnings) {
      warnings.push({ code: warning.code, message: warning.message, layerId: node.sourceLayerId });
    }

    return {
      kind: "raster",
      sourceLayerId: node.sourceLayerId,
      name: node.name,
      visible: node.visible,
      locked: node.locked,
      fragmentSvg,
      empty: false,
      fragmentIndex: node.fragmentIndex,
    };
  }
}
