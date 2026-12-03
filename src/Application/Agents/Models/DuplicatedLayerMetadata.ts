import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";
import { LayerSortingRecord } from "@/Domain/Sorting/Models/LayerSortingRecord";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export class DuplicatedLayerMetadata
{
  static operations(input: {
    readonly manifest: NoSvgManifest;
    readonly scope: NoSvgManifest;
    readonly renames: ReadonlyMap<string, string>;
    readonly rootName?: string;
    readonly rootSourceId: string;
  }): readonly DocumentOperation[]
  {
    const operations: DocumentOperation[] = [];
    const taken = ParameterIdScope.collectIds(input.scope);

    const ordered = [...input.renames].sort(([a], [b]) => {
      if (a === input.rootSourceId) {
        return -1;
      }

      if (b === input.rootSourceId) {
        return 1;
      }

      return 0;
    });

    for (const [sourceId, copyId] of ordered) {
      const record = input.manifest.layers[sourceId];

      if (record === undefined) {
        continue;
      }

      const isRoot = sourceId === input.rootSourceId;
      const name = isRoot ? input.rootName ?? record.name : record.name;

      if (name.length > 0) {
        operations.push({ type: "rename_layer", layerId: copyId, name });
      }

      if (record.description !== undefined || record.tags !== undefined) {
        operations.push({
          type: "set_layer_metadata",
          layerId: copyId,
          ...(record.description === undefined ? {} : { description: record.description }),
          ...(record.tags === undefined ? {} : { tags: [...record.tags] }),
        });
      }

      if (record.sortingLayer !== undefined || record.sortingOrder !== undefined) {
        operations.push({ type: "set_layer_sorting", layerId: copyId, ...LayerSortingRecord.ownOf(record) });
      }

      const parameters = DuplicatedLayerMetadata.rebase(record.params, input.renames, copyId, taken);

      if (parameters !== null) {
        operations.push({ type: "set_parameter_definitions", layerId: copyId, parameters });
      }
    }

    return operations;
  }

  private static rebase(params: readonly ParameterDef[] | undefined, renames: ReadonlyMap<string, string>, copyId: string, taken: Set<string>): readonly ParameterDef[] | null
  {
    if (params === undefined || params.length === 0) {
      return null;
    }

    return params.map((parameter) => {
      const id = ParameterIdScope.uniqueId(parameter.id, copyId, taken);

      taken.add(id);

      return {
        ...parameter,
        id,
        bindings: parameter.bindings.map((binding) => ({ ...binding, element: renames.get(binding.element) ?? binding.element })),
      };
    });
  }
}
