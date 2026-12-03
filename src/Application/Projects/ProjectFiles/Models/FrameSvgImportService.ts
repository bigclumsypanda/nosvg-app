import { FRAME_SVG_IMPORT_CONFIG } from "@/Application/Documents/Config/FrameSvgImportConfig";
import { FrameSvgImportOperations } from "@/Application/Documents/Import/FrameSvgImportOperations";
import { FrameSvgPlacement } from "@/Application/Documents/Import/FrameSvgPlacement";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { FrameSvgImportCommand } from "../Interfaces/FrameSvgImportCommand";
import type { FrameSvgImportOutcome } from "../Interfaces/FrameSvgImportOutcome";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";

export class FrameSvgImportService
{
  static importInto(coordinator: ProjectTransactionCoordinator, command: FrameSvgImportCommand): FrameSvgImportOutcome
  {
    const engine = coordinator.adapterFor(command.frameId).engine;
    const state = engine.treeState();
    const slot = FrameSvgImportService.slotAbove(state.artwork, command.aboveLayerId ?? null);

    const placed = FrameSvgImportOperations.build({
      artwork: state.artwork,
      plan: command.plan,
      transform: FrameSvgPlacement.transform({ source: command.plan.viewBox, target: state.manifest.canvas.viewBox, anchor: command.anchor }),
      parentId: slot.parentId,
      index: slot.index,
    });

    engine.submit({ source: "human", baseRevision: engine.revision, operations: placed.operations, label: FRAME_SVG_IMPORT_CONFIG.commitSummary });

    if (command.bridgeCommit) {
      coordinator.noteFrameCommit(command.frameId, FRAME_SVG_IMPORT_CONFIG.commitSummary);
    }

    return { frameId: command.frameId, layerId: placed.layerId, warnings: command.plan.warnings, rasterOnly: command.plan.rasterOnly };
  }

  private static slotAbove(artwork: SvgTree, layerId: string | null): { readonly parentId: string; readonly index: number | null }
  {
    const frontmost = { parentId: BASE_LAYER_ID, index: null };
    const target = layerId === null || layerId === BASE_LAYER_ID ? undefined : SvgNavigation.findByManagedId(artwork, layerId);

    if (target === undefined || target.path.length === 0) {
      return frontmost;
    }

    const parent = SvgNavigation.nodeAt(artwork, target.path.slice(0, -1));
    const parentId = parent.kind === "element" ? SvgNavigation.getAttribute(parent, DATA_NOSVG_ID) : undefined;

    return parentId === undefined ? frontmost : { parentId, index: (target.path.at(-1) ?? 0) + 1 };
  }
}
