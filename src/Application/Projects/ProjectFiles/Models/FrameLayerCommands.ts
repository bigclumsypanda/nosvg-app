import type { TransformSelection } from "@/Domain/Geometry/Interfaces/TransformSelection";
import type { TransformSelectionTarget } from "@/Domain/Geometry/Interfaces/TransformSelectionTarget";
import { TransformManipulation } from "@/Domain/Geometry/Models/TransformManipulation";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { FRAME_LAYER_COMMAND_CONFIG } from "../Config/FrameLayerCommandConfig";
import type { FrameLayerTransformCommand } from "../Interfaces/FrameLayerTransformCommand";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";

export class FrameLayerCommands
{
  static selection(coordinator: ProjectTransactionCoordinator, input: { readonly frameId: FrameId; readonly layerIds: readonly string[] }): TransformSelection | null
  {
    const engine = coordinator.adapterFor(input.frameId).engine;
    const tree = new LayerService(engine).project();
    const nodes = input.layerIds.map((id) => tree.byId.get(id));
    const targets: TransformSelectionTarget[] = [];

    for (const node of nodes) {
      if (node === undefined || !node.visible) {
        return null;
      }

      targets.push({ id: node.id, path: node.path, locked: node.locked });
    }

    return TransformManipulation.selection(engine.treeState().artwork, targets);
  }

  static transform(coordinator: ProjectTransactionCoordinator, command: FrameLayerTransformCommand): boolean
  {
    const selection = FrameLayerCommands.selection(coordinator, command);

    if (selection === null) {
      return false;
    }

    const engine = coordinator.adapterFor(command.frameId).engine;
    const operations = TransformManipulation.operations(engine.treeState().artwork, selection, command.delta);

    engine.submit({ source: "human", baseRevision: engine.revision, operations, label: FRAME_LAYER_COMMAND_CONFIG.transformSummary });
    FrameLayerCommands.bridge(coordinator, { frameId: command.frameId, bridgeCommit: command.bridgeCommit, summary: FRAME_LAYER_COMMAND_CONFIG.transformSummary });

    return true;
  }

  static setVisibility(coordinator: ProjectTransactionCoordinator, command: { readonly frameId: FrameId; readonly layerId: string; readonly visible: boolean; readonly bridgeCommit: boolean }): void
  {
    new LayerService(coordinator.adapterFor(command.frameId).engine).setVisibility(command.layerId, command.visible);
    FrameLayerCommands.bridge(coordinator, { frameId: command.frameId, bridgeCommit: command.bridgeCommit, summary: FRAME_LAYER_COMMAND_CONFIG.visibilitySummary });
  }

  static delete(coordinator: ProjectTransactionCoordinator, command: { readonly frameId: FrameId; readonly layerIds: readonly string[]; readonly bridgeCommit: boolean }): void
  {
    new LayerService(coordinator.adapterFor(command.frameId).engine).deleteLayers(command.layerIds);
    FrameLayerCommands.bridge(coordinator, { frameId: command.frameId, bridgeCommit: command.bridgeCommit, summary: FRAME_LAYER_COMMAND_CONFIG.deleteSummary });
  }

  private static bridge(coordinator: ProjectTransactionCoordinator, input: { readonly frameId: FrameId; readonly bridgeCommit: boolean; readonly summary: string }): void
  {
    if (input.bridgeCommit) {
      coordinator.noteFrameCommit(input.frameId, input.summary);
    }
  }
}
