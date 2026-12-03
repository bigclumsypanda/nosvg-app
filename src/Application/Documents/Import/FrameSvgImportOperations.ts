import { LayerIdFactory } from "@/Domain/Layers/Models/LayerIdFactory";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { CyrillicTransliterator } from "@/Shared/Language/Models/CyrillicTransliterator";

import { FRAME_SVG_IMPORT_CONFIG } from "../Config/FrameSvgImportConfig";
import type { FrameSvgImportAdoption } from "../Interfaces/FrameSvgImportAdoption";
import type { FrameSvgImportOperationSet } from "../Interfaces/FrameSvgImportOperationSet";
import type { FrameSvgImportPlacement } from "../Interfaces/FrameSvgImportPlacement";
import type { FrameSvgImportPlan } from "../Interfaces/FrameSvgImportPlan";
import { FrameSvgFragmentBuilder } from "./FrameSvgFragmentBuilder";

export class FrameSvgImportOperations
{
  static build(placement: FrameSvgImportPlacement): FrameSvgImportOperationSet
  {
    const adoption = FrameSvgImportOperations.adopt(placement);

    return { operations: FrameSvgImportOperations.operations(placement.plan, adoption, placement), layerId: adoption.layerId };
  }

  static adopt(placement: FrameSvgImportPlacement): FrameSvgImportAdoption
  {
    const fragment = FrameSvgFragmentBuilder.build({ root: placement.plan.root, rootId: FrameSvgImportOperations.rootIdFor(placement.plan.layerName), transform: placement.transform });
    const adopted = SubtreeIdDuplicator.adopt(placement.artwork, fragment);
    const layerId = SvgNavigation.getAttribute(adopted.node, DATA_NOSVG_ID) ?? FRAME_SVG_IMPORT_CONFIG.fallbackLayerId;
    const importedIds = new Set(fragment.children.flatMap((child) => ElementIdCollector.collectManagedIds(child)));

    return { node: adopted.node, layerId, renames: adopted.renames, importedIds };
  }

  static operations(plan: FrameSvgImportPlan, adoption: FrameSvgImportAdoption, target: Pick<FrameSvgImportPlacement, "parentId" | "index">): DocumentOperation[]
  {
    return [
      { type: "add_subtree", parentId: target.parentId, index: target.index, subtreeXml: SvgSerializer.toXml(adoption.node) },
      { type: "rename_layer", layerId: adoption.layerId, name: LayerIdFactory.truncateName(plan.layerName) },
      ...FrameSvgImportOperations.metadataOperations({ plan, importedIds: adoption.importedIds, renames: adoption.renames }),
    ];
  }

  private static rootIdFor(layerName: string): string
  {
    const slug = LayerIdFactory.slug(CyrillicTransliterator.transliterate(layerName));

    return slug === "layer" ? FRAME_SVG_IMPORT_CONFIG.fallbackLayerId : `${FRAME_SVG_IMPORT_CONFIG.fallbackLayerId}-${slug}`;
  }

  private static metadataOperations(input: {
    readonly plan: FrameSvgImportPlan;
    readonly importedIds: ReadonlySet<string>;
    readonly renames: ReadonlyMap<string, string>;
  }): DocumentOperation[]
  {
    const operations: DocumentOperation[] = [];

    for (const [sourceId, metadata] of Object.entries(input.plan.layers)) {
      if (!input.importedIds.has(sourceId)) {
        continue;
      }

      const layerId = input.renames.get(sourceId) ?? sourceId;
      operations.push({ type: "rename_layer", layerId, name: LayerIdFactory.truncateName(metadata.name) });

      if (metadata.description !== undefined) {
        operations.push({ type: "set_layer_metadata", layerId, description: metadata.description });
      }
    }

    return operations;
  }
}
