import type { FrameSvgImportAdoption } from "@/Application/Documents/Interfaces/FrameSvgImportAdoption";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { MutationRuntime } from "../../Interfaces/MutationRuntime";
import { ArtworkAttributeEditor } from "../../Parameters/Models/ArtworkAttributeEditor";
import { ParameterExpansionWarnings } from "../../Parameters/Models/ParameterExpansionWarnings";
import { ParameterIdOwners } from "../../Parameters/Models/ParameterIdOwners";
import type { TraceImportLayerPlan } from "../Interfaces/TraceImportLayerPlan";
import type { TraceLayerParameters } from "../Interfaces/TraceLayerParameters";

export class TraceImportParameters
{
  static apply(adoption: FrameSvgImportAdoption, layers: readonly TraceImportLayerPlan[], context: { readonly runtime: MutationRuntime; readonly manifest: NoSvgManifest }): TraceLayerParameters
  {
    const rename = (id: string): string => adoption.renames.get(id) ?? id;
    const taken = new Set(ParameterIdOwners.collect(context.manifest, null).keys());
    const tree = { root: adoption.node, trailing: "" };
    const operations: DocumentOperation[] = [];
    const warnings: { code: string; message: string }[] = [];
    const layerIds = new Map<string, string>();
    let edited = adoption.node;

    for (const layer of layers) {
      const group = SvgNavigation.findBySvgId(tree, rename(layer.elementId));
      const layerId = group === undefined ? undefined : SvgNavigation.getAttribute(group.node, DATA_NOSVG_ID);

      if (group === undefined || layerId === undefined) {
        continue;
      }

      layerIds.set(layer.elementId, layerId);

      const entries = layer.parameters.map((parameter) => ({
        ...parameter,
        id: TraceImportParameters.unique(parameter.id, taken),
        bindings: parameter.bindings.map((binding) => ({ ...binding, element: rename(binding.element) })),
      }));

      const expansion = context.runtime.expandParameters({ entries, layerId, root: group.node, rootAliases: [] });

      edited = ArtworkAttributeEditor.apply(edited, expansion.edits);
      warnings.push(...ParameterExpansionWarnings.from(expansion));

      if (expansion.parameters.length > 0) {
        operations.push({ type: "set_parameter_definitions", layerId, parameters: expansion.parameters });
      }
    }

    return { node: edited, operations, layerIds, warnings };
  }

  private static unique(base: string, taken: Set<string>): string
  {
    let id = base;

    for (let suffix = 2; taken.has(id); suffix += 1) {
      id = `${base}-${suffix}`;
    }

    taken.add(id);

    return id;
  }
}
