import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { OperationError } from "./OperationError";

export class LayerRecord
{
  static update(manifest: NoSvgManifest, layerId: string, op: DocumentOperation, update: (layer: LayerMetadata) => LayerMetadata): NoSvgManifest
  {
    const layer = manifest.layers[layerId];

    if (layer === undefined) {
      throw new OperationError(`layer '${layerId}' not found in the manifest`, op);
    }

    return {
      ...manifest,
      layers: { ...manifest.layers, [layerId]: update(layer) },
    };
  }

  static ensure(state: DocumentState, layerId: string, op: DocumentOperation): NoSvgManifest
  {
    if (state.manifest.layers[layerId] !== undefined) {
      return state.manifest;
    }

    if (SvgNavigation.findByManagedId(state.artwork, layerId) === undefined) {
      throw new OperationError(`layer '${layerId}' not found in the manifest or artwork`, op);
    }

    return {
      ...state.manifest,
      layers: { ...state.manifest.layers, [layerId]: { name: layerId } },
    };
  }
}
