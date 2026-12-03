import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { DRAWING_COMMIT_CONFIG } from "../Config/DrawingCommitConfig";

export class DrawingLayerCounter
{
  static nextIndex(coordinator: ProjectTransactionCoordinator, frameId: FrameId): number
  {
    try {
      const { manifest } = coordinator.adapterFor(frameId).engine.treeState();
      const sketches = Object.values(manifest.layers).filter((layer) => layer.tags?.includes(DRAWING_COMMIT_CONFIG.layerTag) === true);

      return sketches.length + 1;
    } catch {
      return 1;
    }
  }
}
