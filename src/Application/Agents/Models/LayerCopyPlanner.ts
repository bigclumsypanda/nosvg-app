import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";
import { SubtreeDependencyCollector } from "@/Application/Documents/Subtree/SubtreeDependencyCollector";
import { SubtreeSelectionResolver } from "@/Application/Documents/Subtree/SubtreeSelectionResolver";
import { SubtreeTreeWalker } from "@/Application/Documents/Subtree/SubtreeTreeWalker";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { LayerCopyPlan } from "../Interfaces/LayerCopyPlan";

export class LayerCopyPlanner
{
  static plan(input: { readonly source: SvgTree; readonly target: SvgTree; readonly layerId: string; readonly rootId: string }): LayerCopyPlan
  {
    const resolved = SvgNavigation.findByManagedId(input.source, input.layerId);

    if (resolved === undefined) {
      throw new Error(`duplicate_layer: layer '${input.layerId}' does not exist`);
    }

    const warnings: SubtreeExtractionWarning[] = [];
    const packed = LayerCopyPlanner.packDependencies(input.source, resolved.node, warnings);
    const isScene = input.layerId === BASE_LAYER_ID;
    const rootRename = new Map([[BASE_LAYER_ID, input.rootId]]);
    const detached = isScene ? SubtreeIdDuplicator.cloneElement(packed, rootRename) : packed;
    const adopted = SubtreeIdDuplicator.adopt(input.target, detached);
    const renames = new Map<string, string>();

    for (const managedId of ElementIdCollector.collectManagedIds(resolved.node)) {
      const detachedId = isScene ? rootRename.get(managedId) ?? managedId : managedId;

      renames.set(managedId, adopted.renames.get(detachedId) ?? detachedId);
    }

    return {
      subtreeXml: SvgSerializer.toXml(adopted.node),
      newRootId: renames.get(input.layerId) ?? input.layerId,
      renames,
      warnings,
    };
  }

  private static packDependencies(source: SvgTree, node: SvgElement, warnings: SubtreeExtractionWarning[]): SvgElement
  {
    const selectedContent = new Set<SvgElement>();
    SubtreeTreeWalker.visitElements(node, [], (element) => selectedContent.add(element));

    const { dependencies } = SubtreeDependencyCollector.collect({
      warnings,
      idIndex: SubtreeSelectionResolver.indexElements(source, warnings),
      selectedContent,
      selectedContentIds: SubtreeSelectionResolver.collectElementIds(selectedContent),
      referenceRoots: [node],
    });

    const clone = SubtreeTreeWalker.cloneElement(node);

    if (dependencies.length === 0) {
      return clone;
    }

    const defs: SvgElement = { kind: "element", name: "defs", attrs: [], children: dependencies };

    return { ...clone, children: [defs, ...clone.children] };
  }
}
