import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerIdFactory } from "@/Domain/Layers/Models/LayerIdFactory";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";

import { DRAWING_COMMIT_CONFIG } from "../Config/DrawingCommitConfig";
import type { LayerEditCommitRequest } from "../Interfaces/LayerEditCommitRequest";
import type { LayerEditCommitResult } from "../Interfaces/LayerEditCommitResult";
import { LayerEditParameterSync } from "./LayerEditParameterSync";

export class LayerEditCommitService
{
  static commit(coordinator: ProjectTransactionCoordinator, request: LayerEditCommitRequest): LayerEditCommitResult
  {
    const engine = coordinator.adapterFor(request.frameId).engine;
    const subtreeXml = SvgSerializer.toXml(request.root);
    const exists = SvgNavigation.findByManagedId(engine.treeState().artwork, request.layerId) !== undefined;

    if (!exists && LayerEditCommitService.isEmpty(request.root)) {
      return { layerId: null, removedParameters: [] };
    }

    const result = exists ? LayerEditCommitService.replace(engine, request, subtreeXml) : LayerEditCommitService.create(engine, request, subtreeXml);

    if (request.bridgeCommit) {
      coordinator.noteFrameCommit(request.frameId, DRAWING_COMMIT_CONFIG.editSummary);
    }

    return result;
  }

  private static replace(engine: TransactionEngine, request: LayerEditCommitRequest, subtreeXml: string): LayerEditCommitResult
  {
    const replace: DocumentOperation = { type: "replace_subtree", targetId: request.layerId, subtreeXml };
    const sync = LayerEditCommitService.parameterSync(engine, request);

    if (sync !== null) {
      try {
        LayerEditCommitService.submit(engine, [replace, { type: "set_parameter_definitions", layerId: request.layerId, parameters: sync.parameters }]);

        return { layerId: request.layerId, removedParameters: sync.removed };
      } catch (error) {
        console.warn("[nosvg] layer controls could not be reconciled; committing the artwork alone", error);
      }
    }

    LayerEditCommitService.submit(engine, [replace]);

    return { layerId: request.layerId, removedParameters: [] };
  }

  private static create(engine: TransactionEngine, request: LayerEditCommitRequest, subtreeXml: string): LayerEditCommitResult
  {
    LayerEditCommitService.submit(engine, [
      { type: "add_subtree", parentId: BASE_LAYER_ID, index: null, subtreeXml },
      { type: "rename_layer", layerId: request.layerId, name: LayerIdFactory.truncateName(request.layerName) },
      { type: "set_layer_metadata", layerId: request.layerId, description: request.description, tags: [DRAWING_COMMIT_CONFIG.layerTag] },
    ]);

    return { layerId: request.layerId, removedParameters: [] };
  }

  private static parameterSync(engine: TransactionEngine, request: LayerEditCommitRequest): ReturnType<typeof LayerEditParameterSync.reconcile>
  {
    const { artwork, manifest } = engine.treeState();
    const parameters = manifest.layers[request.layerId]?.params ?? [];
    const target = SvgNavigation.findByManagedId(artwork, request.layerId);

    if (parameters.length === 0 || target === undefined || target.path.length === 0) {
      return null;
    }

    const next = SvgMutations.replaceChild(artwork, target.path.slice(0, -1), target.path[target.path.length - 1] ?? 0, request.root).tree;

    return LayerEditParameterSync.reconcile(next, request.layerId, parameters);
  }

  private static submit(engine: TransactionEngine, operations: readonly DocumentOperation[]): void
  {
    engine.submit({ source: "human", baseRevision: engine.revision, operations, label: DRAWING_COMMIT_CONFIG.editSummary });
  }

  private static isEmpty(root: SvgElement): boolean
  {
    return root.children.every((child) => child.kind !== "element" || child.name === "defs");
  }
}
