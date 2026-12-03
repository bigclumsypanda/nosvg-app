import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

import type { ParameterIdRepairRename } from "../Interfaces/ParameterIdRepairRename";
import type { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";

// The native save gate rejects a frame with duplicate parameter ids; older documents would never save again, so heal them first.
export class ProjectParameterIdRepair
{
  static readonly SUMMARY = "Repair duplicate parameter ids";

  static healAndReport(coordinator: ProjectTransactionCoordinator): number
  {
    try {
      const renames = ProjectParameterIdRepair.repair(coordinator);

      if (renames.length > 0) {
        StructuredLoggerFactory.applicationLogger.log("warn", "project.duplicate-parameters.repaired", {
          count: renames.length,
          renames: renames.slice(0, 10).map((rename) => ({ frame: rename.frameId, layer: rename.layerId, from: rename.from, to: rename.to })),
        });
      }
    } catch (error) {
      StructuredLoggerFactory.applicationLogger.error("project.duplicate-parameters.repair-failed", error);
    }

    return coordinator.revision;
  }

  static repair(coordinator: ProjectTransactionCoordinator): readonly ParameterIdRepairRename[]
  {
    const renames: ParameterIdRepairRename[] = [];

    for (const frame of coordinator.state.frames) {
      const engine = coordinator.adapterFor(frame.id).engine;
      const manifest = engine.treeState().manifest;

      if (ParameterIdScope.findDuplicates(manifest).length === 0) {
        continue;
      }

      const repaired = ParameterIdScope.repair(manifest);

      if (repaired.renames.length === 0) {
        continue;
      }

      const changedLayers = new Set(repaired.renames.map((rename) => rename.layerId));

      const operations: DocumentOperation[] = [...changedLayers].map((layerId): DocumentOperation => ({
        type: "set_parameter_definitions",
        layerId,
        parameters: [...(repaired.manifest.layers[layerId]?.params ?? [])],
      }));

      engine.submit({
        source: "system",
        baseRevision: engine.revision,
        operations,
        label: ProjectParameterIdRepair.SUMMARY,
      });

      coordinator.noteFrameCommit(frame.id, ProjectParameterIdRepair.SUMMARY);

      for (const rename of repaired.renames) {
        renames.push({ frameId: frame.id, ...rename });
      }
    }

    return renames;
  }
}
