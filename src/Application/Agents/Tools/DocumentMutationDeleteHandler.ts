import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationDeleteHandler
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
      requireTarget,
      assertUnlockedTarget,
      assertSubtreeUnlocked,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const fingerprintPayload = { layerId };

      const replay = checkReplay("delete_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("delete_layer", startedAt, operationId, replay.replay));
        }

        report("delete_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "delete_layer");
        assertUnlockedTarget(layerId);
        assertSubtreeUnlocked(layerId);
        const commit = submit(baseRevision, [{ type: "delete_subtree", targetId: layerId }], operationId);

        return Promise.resolve(finish("delete_layer", startedAt, operationId, "delete", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("delete_layer", startedAt, error));
      }
    };
  }
}
