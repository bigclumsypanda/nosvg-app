import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import type { CompiledDrawOrder } from "../Interfaces/CompiledDrawOrder";
import type { DrawOrderInput } from "../Interfaces/DrawOrderInput";
import type { DrawOrderItem } from "../Interfaces/DrawOrderItem";
import { DrawOrderAssembler } from "./DrawOrderAssembler";
import { DrawOrderItemCollector } from "./DrawOrderItemCollector";
import { DrawOrderPartCollector } from "./DrawOrderPartCollector";
import { LayerSortingResolver } from "./LayerSortingResolver";

export class DrawOrderCompiler
{
  static compile(input: DrawOrderInput): CompiledDrawOrder
  {
    const unchanged: CompiledDrawOrder = { artwork: input.artwork, manifest: input.manifest, reordered: false, aliases: new Map(), ranks: new Map(), parts: new Map() };

    if (!LayerSortingResolver.hasOwnSorting(input.manifest)) {
      return unchanged;
    }

    const resolver = new LayerSortingResolver(input.manifest, input.sortingLayers);
    const collected = DrawOrderItemCollector.collect(input.artwork, resolver);

    if (collected === null) {
      return unchanged;
    }

    const sorted = [...collected].sort((left, right) => LayerSortingResolver.compare(left.key, right.key));
    const assembled = DrawOrderAssembler.assemble(sorted, DrawOrderCompiler.managedIds(input.artwork));

    return {
      artwork: { root: assembled.root, trailing: input.artwork.trailing },
      manifest: DrawOrderCompiler.withDerivedRecords(input.manifest, assembled.derived),
      reordered: true,
      aliases: DrawOrderCompiler.aliasesOf(assembled.derived),
      ranks: DrawOrderCompiler.ranksOf(sorted),
      parts: DrawOrderPartCollector.collect(sorted, new Set(assembled.derived.values())),
    };
  }

  private static withDerivedRecords(manifest: NoSvgManifest, derived: ReadonlyMap<string, string>): NoSvgManifest
  {
    if (derived.size === 0) {
      return manifest;
    }

    const layers: Record<string, LayerMetadata> = { ...manifest.layers };

    for (const [derivedId, sourceId] of derived) {
      const source = manifest.layers[sourceId];

      layers[derivedId] = {
        name: source?.name ?? sourceId,
        ...(source?.description === undefined ? {} : { description: source.description }),
        ...(source?.tags === undefined ? {} : { tags: source.tags }),
        ...(source?.locked === undefined ? {} : { locked: source.locked }),
      };
    }

    return { ...manifest, layers };
  }

  private static aliasesOf(derived: ReadonlyMap<string, string>): ReadonlyMap<string, readonly string[]>
  {
    const aliases = new Map<string, string[]>();

    for (const [derivedId, sourceId] of derived) {
      aliases.set(sourceId, [...(aliases.get(sourceId) ?? []), derivedId]);
    }

    return aliases;
  }

  private static ranksOf(sorted: readonly DrawOrderItem[]): ReadonlyMap<string, number>
  {
    const ranks = new Map<string, number>();

    for (const [index, item] of sorted.entries()) {
      for (const link of item.chain) {
        DrawOrderCompiler.noteManaged(ranks, SvgNavigation.getAttribute(link.element, DATA_NOSVG_ID), index);
      }

      DrawOrderCompiler.noteSubtree(ranks, item.node, index);
    }

    return ranks;
  }

  private static noteSubtree(ranks: Map<string, number>, node: SvgNode, index: number): void
  {
    if (node.kind !== "element") {
      return;
    }

    DrawOrderCompiler.noteManaged(ranks, SvgNavigation.getAttribute(node, DATA_NOSVG_ID), index);

    for (const child of node.children) {
      DrawOrderCompiler.noteSubtree(ranks, child, index);
    }
  }

  private static noteManaged(ranks: Map<string, number>, id: string | undefined, index: number): void
  {
    if (id !== undefined && id.length > 0) {
      ranks.set(id, index);
    }
  }

  private static managedIds(artwork: SvgTree): ReadonlySet<string>
  {
    const ids = new Set<string>();

    const visit = (node: SvgNode): void => {
      if (node.kind !== "element") {
        return;
      }

      const id = SvgNavigation.getAttribute(node, DATA_NOSVG_ID);

      if (id !== undefined) {
        ids.add(id);
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(artwork.root);

    return ids;
  }
}
