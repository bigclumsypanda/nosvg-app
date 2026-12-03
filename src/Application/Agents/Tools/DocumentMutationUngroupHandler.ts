import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationUngroupHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const {
      engine,
      now,
      report,
      checkReplay,
      finish,
      replayStored,
      submit,
      domainFailure,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const fingerprintPayload = { layerId };

      const replay = checkReplay("ungroup_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("ungroup_layer", startedAt, operationId, replay.replay));
        }

        report("ungroup_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork, manifest } = engine.treeState();
        const resolved = SvgNavigation.resolveTarget(artwork, layerId);

        if (resolved === undefined) {
          throw new Error(`ungroup_layer: layer '${layerId}' does not exist`);
        }

        // Only real groups: unwrapping a leaf would delete its artwork and drop its manifest record.
        if (resolved.node.kind !== "element" || resolved.node.name !== "g") {
          throw new Error(`ungroup_layer: layer '${layerId}' is not a group`);
        }

        if (manifest.layers[layerId]?.locked === true) {
          throw new LayerLockedError(layerId);
        }

        for (const childId of ElementIdCollector.collectManagedIds(resolved.node)) {
          if (childId !== layerId && manifest.layers[childId]?.locked === true) {
            throw new LayerLockedError(childId);
          }
        }

        const commit = submit(baseRevision, [{ type: "ungroup", groupId: layerId }], operationId);

        return Promise.resolve(finish("ungroup_layer", startedAt, operationId, "ungroup", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("ungroup_layer", startedAt, error));
      }
    };
  }
}
