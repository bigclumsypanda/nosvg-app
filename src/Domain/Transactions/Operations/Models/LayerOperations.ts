import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";
import { LayerSortingRecord } from "@/Domain/Sorting/Models/LayerSortingRecord";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { ElementIdCollector } from "./ElementIdCollector";
import { LayerRecord } from "./LayerRecord";
import { ManifestRecordBookkeeper } from "./ManifestRecordBookkeeper";
import { OperationError } from "./OperationError";
import { OperationTargets } from "./OperationTargets";
import { SubtreeIdDuplicator } from "./SubtreeIdDuplicator";

export class LayerOperations
{
  static applyDuplicateLayer(state: DocumentState, op: Extract<DocumentOperation, { type: "duplicate_layer" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.sourceId);

    if (resolved === undefined) {
      throw new OperationError(`duplicate_layer: source '${op.sourceId}' not found`, op);
    }

    if (resolved.path.length === 0) {
      throw new OperationError("duplicate_layer: cannot duplicate the document root", op);
    }

    if (SvgNavigation.findByManagedId(state.artwork, op.newId) !== undefined) {
      throw new OperationError(`duplicate_layer: newId '${op.newId}' already exists`, op);
    }

    const { node: clone, renames } = SubtreeIdDuplicator.duplicate(state.artwork, resolved.path, op.newId);
    const parentPath = resolved.path.slice(0, -1);
    const sourceIndex = resolved.path[resolved.path.length - 1]!;
    const targetIndex = op.index ?? sourceIndex + 1;
    const artwork = SvgMutations.insertChild(state.artwork, parentPath, targetIndex, clone);
    OperationTargets.assertUniqueManagedIds(artwork, op);
    let manifest = ManifestRecordBookkeeper.add(state.manifest, ElementIdCollector.collectManagedIds(clone));
    // Remap parameter ids too: they share one manifest-wide namespace and the native save gate rejects the frame on any repeat.
    const sourceRecord = state.manifest.layers[op.sourceId];
    const sorting = LayerSortingRecord.ownOf(sourceRecord);

    if (sourceRecord?.params === undefined && Object.keys(sorting).length > 0) {
      manifest = { ...manifest, layers: { ...manifest.layers, [op.newId]: { name: op.newId, ...sorting } } };
    }

    if (sourceRecord?.params !== undefined) {
      const taken = ParameterIdScope.collectIds(state.manifest);

      const params = sourceRecord.params.map((param) => {
        const id = ParameterIdScope.uniqueId(param.id, op.newId, taken);

        taken.add(id);

        return {
          ...param,
          id,
          bindings: param.bindings?.map((binding) => ({
            ...binding,
            element: renames.get(binding.element) ?? binding.element,
          })),
        };
      });

      manifest = {
        ...manifest,
        layers: { ...manifest.layers, [op.newId]: { name: op.newId, params, ...sorting } },
      };
    }

    return { ...DocumentStateMutations.withArtwork(state, artwork), manifest };
  }

  static applySetLayerMetadata(state: DocumentState, op: Extract<DocumentOperation, { type: "set_layer_metadata" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);

    return DocumentStateMutations.withManifest(
      state,
      LayerRecord.update(manifest, op.layerId, op, (layer) => ({
        ...layer,
        ...(op.description !== undefined ? { description: op.description ?? undefined } : {}),
        ...(op.tags !== undefined ? { tags: [...op.tags] } : {}),
        ...(op.flags !== undefined ? { flags: op.flags === null ? undefined : { ...op.flags } } : {}),
      })),
    );
  }

  static applySetLayerSorting(state: DocumentState, op: Extract<DocumentOperation, { type: "set_layer_sorting" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);

    return DocumentStateMutations.withManifest(state, LayerRecord.update(manifest, op.layerId, op, (layer) => LayerSortingRecord.apply(layer, op)));
  }

  static applyRenameLayer(state: DocumentState, op: Extract<DocumentOperation, { type: "rename_layer" }>): DocumentState
  {
    const manifest = LayerRecord.ensure(state, op.layerId, op);
    const renamed = LayerRecord.update(manifest, op.layerId, op, (layer) => ({ ...layer, name: op.name }));

    if (op.layerId !== BASE_LAYER_ID) {
      return DocumentStateMutations.withManifest(state, renamed);
    }

    return DocumentStateMutations.withManifest(state, {
      ...renamed,
      document: { ...renamed.document, name: op.name },
    });
  }

  static applySetVisibility(state: DocumentState, op: Extract<DocumentOperation, { type: "set_visibility" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`set_visibility: target '${op.targetId}' not found`, op);
    }

    let artwork = SvgMutations.setAttribute(state.artwork, resolved.path, "display", op.visible ? null : "none");

    if (op.visible) {
      artwork = SvgMutations.setAttribute(artwork, resolved.path, "visibility", null);
    }

    return DocumentStateMutations.withArtwork(state, artwork);
  }

  static applySetLocked(state: DocumentState, op: Extract<DocumentOperation, { type: "set_locked" }>): DocumentState
  {
    if (op.layerId === BASE_LAYER_ID && op.locked) {
      throw new OperationError("set_locked: the Base layer must remain editable", op);
    }

    const manifest = LayerRecord.ensure(state, op.layerId, op);

    return DocumentStateMutations.withManifest(state, LayerRecord.update(manifest, op.layerId, op, (layer) => ({ ...layer, locked: op.locked })));
  }

  static applySetDocumentName(state: DocumentState, op: Extract<DocumentOperation, { type: "set_document_name" }>): DocumentState
  {
    const base = state.manifest.layers[BASE_LAYER_ID];
    const layers = base === undefined ? state.manifest.layers : { ...state.manifest.layers, [BASE_LAYER_ID]: { ...base, name: op.name } };

    return DocumentStateMutations.withManifest(state, {
      ...state.manifest,
      document: { ...state.manifest.document, name: op.name },
      layers,
    });
  }
}
