import { syntheticArtworkFragmentName } from "@/Application/Documents/Config/LayeredExportConfig";
import type { LayeredDecomposedNode } from "@/Application/Documents/Interfaces/LayeredExportDecomposition";
import type { LayeredExportWarning } from "@/Application/Documents/Interfaces/LayeredExportWarning";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { LayeredExportFlattenGuard } from "./LayeredExportFlattenGuard";
import { LayeredExportRunCollector } from "./LayeredExportRunCollector";

export class LayeredExportDecomposer
{
  static decomposeRoots(input: {
    readonly tree: SvgTree;
    readonly manifest: NoSvgManifest;
    readonly semanticById: ReadonlyMap<string, SemanticNode>;
    readonly roots: readonly { readonly id: string; readonly path: ChildPath }[];
    readonly warnings: LayeredExportWarning[];
  }): LayeredDecomposedNode[]
  {
    return input.roots.map((root) => LayeredExportDecomposer.decomposeNode(input.tree, input.manifest, input.semanticById, root.id, root.path, input.warnings));
  }

  private static decomposeNode(
    tree: SvgTree,
    manifest: NoSvgManifest,
    semanticById: ReadonlyMap<string, SemanticNode>,
    id: string,
    path: ChildPath,
    warnings: LayeredExportWarning[],
  ): LayeredDecomposedNode
  {
    const semantic = semanticById.get(id);
    const record = manifest.layers[id];
    const name = semantic?.name ?? record?.name ?? id;
    const visible = semantic?.visible ?? true;
    const locked = record?.locked ?? false;
    const node = LayeredExportDecomposer.elementAt(tree, path);

    if (node === null || LayeredExportDecomposer.hasNoElementChildren(node)) {
      return {
        kind: "raster",
        sourceLayerId: id,
        name,
        visible,
        locked,
        targetPath: path,
        keepPaths: null,
        empty: true,
        fragmentIndex: 0,
      };
    }

    const childIds = semantic?.children.map((child) => child.id) ?? [];

    if (childIds.length === 0) {
      return {
        kind: "raster",
        sourceLayerId: id,
        name,
        visible,
        locked,
        targetPath: path,
        keepPaths: null,
        empty: false,
        fragmentIndex: 0,
      };
    }

    const collected = LayeredExportRunCollector.collect(node, path);

    if (collected.flattenReason !== null) {
      LayeredExportDecomposer.warnFlatten(warnings, id, name, collected.flattenReason);

      return LayeredExportDecomposer.flattened(id, name, visible, locked, path);
    }

    const childItems = collected.items.filter((item) => item.kind === "child");
    const ownedRuns = collected.items.filter((item) => item.kind === "owned");

    if (childItems.length !== childIds.length) {
      LayeredExportDecomposer.warnFlatten(warnings, id, name, "hierarchy traversal diverged from the canonical semantic tree");

      return LayeredExportDecomposer.flattened(id, name, visible, locked, path);
    }

    const decomposedChildren = childItems.map((item) => {
      if (item.kind === "child") {
        return LayeredExportDecomposer.decomposeNode(tree, manifest, semanticById, item.layerId, item.path, warnings);
      }

      return LayeredExportDecomposer.flattened(id, name, visible, locked, path);
    });

    const contributingLeaves = LayeredExportDecomposer.countContributingLeaves(decomposedChildren) + ownedRuns.length;
    const ownReason = LayeredExportFlattenGuard.sensitiveReason(node);

    if (ownReason !== null && contributingLeaves > 1) {
      LayeredExportDecomposer.warnFlatten(warnings, id, name, ownReason);

      return LayeredExportDecomposer.flattened(id, name, visible, locked, path);
    }

    if (ownedRuns.length === 0) {
      return {
        kind: "group",
        sourceLayerId: id,
        name,
        visible,
        locked,
        children: decomposedChildren,
      };
    }

    let fragmentIndex = 0;
    let childCursor = 0;
    const children: LayeredDecomposedNode[] = [];

    for (const item of collected.items) {
      if (item.kind === "owned") {
        children.push({
          kind: "raster",
          sourceLayerId: id,
          name: syntheticArtworkFragmentName(name),
          visible,
          locked,
          targetPath: path,
          keepPaths: item.keepPaths,
          empty: false,
          fragmentIndex,
        });

        fragmentIndex += 1;

        continue;
      }

      children.push(decomposedChildren[childCursor] ?? LayeredExportDecomposer.flattened(id, name, visible, locked, path));
      childCursor += 1;
    }

    return {
      kind: "group",
      sourceLayerId: id,
      name,
      visible,
      locked,
      children,
    };
  }

  private static countContributingLeaves(nodes: readonly LayeredDecomposedNode[]): number
  {
    let count = 0;

    for (const node of nodes) {
      if (node.kind === "raster") {
        count += node.empty ? 0 : 1;

        continue;
      }

      count += LayeredExportDecomposer.countContributingLeaves(node.children);
    }

    return count;
  }

  private static elementAt(tree: SvgTree, path: ChildPath)
  {
    try {
      const node = SvgNavigation.nodeAt(tree, path);

      return node.kind === "element" ? node : null;
    } catch {
      return null;
    }
  }

  private static hasNoElementChildren(node: { readonly children: readonly unknown[] }): boolean
  {
    return node.children.length === 0;
  }

  private static flattened(sourceLayerId: string, name: string, visible: boolean, locked: boolean, targetPath: ChildPath): LayeredDecomposedNode
  {
    return {
      kind: "raster",
      sourceLayerId,
      name,
      visible,
      locked,
      targetPath,
      keepPaths: null,
      empty: false,
      fragmentIndex: 0,
    };
  }

  private static warnFlatten(warnings: LayeredExportWarning[], layerId: string, name: string, reason: string): void
  {
    warnings.push({
      code: "flatten.compositing",
      message: `Layer '${name}' was flattened to one raster layer (${reason})`,
      layerId,
    });
  }
}
