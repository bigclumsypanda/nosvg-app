import type { LayeredRootItem } from "@/Application/Documents/Interfaces/LayeredExportDecomposition";
import type { LayeredExportWarning } from "@/Application/Documents/Interfaces/LayeredExportWarning";
import type { ResolvedLayer } from "@/Application/Documents/Interfaces/ResolvedLayer";
import type { WorkItem } from "@/Application/Documents/Interfaces/WorkItem";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticVisibility } from "@/Domain/Layers/Models/SemanticVisibility";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { LayeredExportFlattenGuard } from "./LayeredExportFlattenGuard";

export class LayeredExportSubsetFlattener
{
  static partition(input: {
    readonly tree: SvgTree;
    readonly manifest: NoSvgManifest;
    readonly semanticById: ReadonlyMap<string, SemanticNode>;
    readonly roots: readonly ResolvedLayer[];
    readonly warnings: LayeredExportWarning[];
  }): LayeredRootItem[]
  {
    let items: WorkItem[] = input.roots.map((root) => LayeredExportSubsetFlattener.rootItem(input.manifest, input.semanticById, root));
    const selectedIds = new Set(input.roots.map((root) => root.id));

    for (;;) {
      const flattened = LayeredExportSubsetFlattener.flattenInnermost(input.tree, input.manifest, input.semanticById, items, selectedIds, input.warnings);

      if (flattened === null) {
        break;
      }

      items = flattened;
    }

    return items.map((item): LayeredRootItem =>
      item.kind === "single" ? { kind: "single", id: item.id, path: item.path } : {
        kind: "subset",
        ancestorId: item.id,
        ancestorPath: item.path,
        coverPaths: item.coverPaths,
        name: item.name,
        visible: item.visible,
        locked: item.locked,
        neutralizePaths: LayeredExportSubsetFlattener.neutralizePaths(item.path, item.hiddenLeafPaths),
      }
    );
  }

  private static rootItem(manifest: NoSvgManifest, semanticById: ReadonlyMap<string, SemanticNode>, root: ResolvedLayer): WorkItem
  {
    const semantic = semanticById.get(root.id);
    const record = manifest.layers[root.id];
    const visible = semantic?.visible ?? true;

    return {
      kind: "single",
      id: root.id,
      path: root.path,
      name: semantic?.name ?? record?.name ?? root.id,
      visible,
      locked: record?.locked ?? false,
      coverPaths: [root.path],
      hiddenLeafPaths: visible ? [] : [root.path],
    };
  }

  private static flattenInnermost(
    tree: SvgTree,
    manifest: NoSvgManifest,
    semanticById: ReadonlyMap<string, SemanticNode>,
    items: readonly WorkItem[],
    selectedIds: ReadonlySet<string>,
    warnings: LayeredExportWarning[],
  ): WorkItem[] | null
  {
    type Candidate = { ancestorId: string; ancestorPath: ChildPath; depth: number; reason: string; covered: number[] };
    const candidates: Candidate[] = [];

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!;

      for (const ancestorId of SemanticVisibility.managedAncestorIds(tree, item.path)) {
        if (selectedIds.has(ancestorId)) {
          continue;
        }

        const found = SvgNavigation.findByManagedId(tree, ancestorId);

        if (found === undefined) {
          continue;
        }

        const reason = LayeredExportFlattenGuard.sensitiveReason(found.node);

        if (reason === null) {
          continue;
        }

        const existing = candidates.find((candidate) => candidate.ancestorId === ancestorId);

        if (existing === undefined) {
          candidates.push({ ancestorId, ancestorPath: found.path, depth: found.path.length, reason, covered: [index] });
        } else {
          existing.covered.push(index);
        }
      }
    }

    const actionable = candidates.filter((candidate) => candidate.covered.length >= 2);

    if (actionable.length === 0) {
      return null;
    }

    actionable.sort((left, right) => right.depth - left.depth);
    const target = actionable[0]!;
    const coveredSet = new Set(target.covered);
    const members = items.filter((_, index) => coveredSet.has(index));
    const semantic = semanticById.get(target.ancestorId);
    const record = manifest.layers[target.ancestorId];

    warnings.push({
      code: "flatten.compositing",
      message: `Layer '${semantic?.name ?? record?.name ?? target.ancestorId}' was flattened to one raster layer (${target.reason})`,
      layerId: target.ancestorId,
    });

    const flattened: WorkItem = {
      kind: "subset",
      id: target.ancestorId,
      path: target.ancestorPath,
      name: members.map((member) => member.name).join(" + ") || semantic?.name || record?.name || target.ancestorId,
      visible: members.every((member) => member.visible),
      locked: members.some((member) => member.locked),
      coverPaths: members.flatMap((member) => member.coverPaths),
      hiddenLeafPaths: members.flatMap((member) => member.hiddenLeafPaths),
    };

    if (!flattened.visible && members.some((member) => member.visible)) {
      warnings.push({
        code: "flatten.mixed-visibility",
        message:
          `Layer '${flattened.name}' mixes visible and hidden artwork: the exported layer is hidden but retains every member's pixels, so re-enabling it can reveal members hidden in the document`,
        layerId: target.ancestorId,
      });
    }

    const next: WorkItem[] = [];
    let inserted = false;

    for (let index = 0; index < items.length; index += 1) {
      if (!coveredSet.has(index)) {
        next.push(items[index]!);

        continue;
      }

      if (!inserted) {
        next.push(flattened);
        inserted = true;
      }
    }

    return next;
  }

  private static neutralizePaths(ancestorPath: ChildPath, hiddenLeafPaths: readonly ChildPath[]): ChildPath[]
  {
    const paths: ChildPath[] = [];
    const seen = new Set<string>();

    for (const leaf of hiddenLeafPaths) {
      for (let length = ancestorPath.length; length <= leaf.length; length += 1) {
        const prefix = leaf.slice(0, length);
        const key = prefix.join(".");

        if (seen.has(key)) {
          continue;
        }

        seen.add(key);
        paths.push(prefix);
      }
    }

    return paths;
  }
}
