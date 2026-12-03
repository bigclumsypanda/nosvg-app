import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import { ParameterIdOwners } from "../Parameters/Models/ParameterIdOwners";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationSetParameterHandler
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
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const parameter = input["parameter"] as string;
      const value: unknown = input["value"];
      const fingerprintPayload = { layerId, parameter, value };

      const replay = checkReplay("set_layer_parameter", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("set_layer_parameter", startedAt, operationId, replay.replay));
        }

        report("set_layer_parameter", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const owners = ParameterIdOwners.collect(engine.treeState().manifest, null);
        const ownerId = owners.get(parameter);

        if (ownerId === undefined) {
          const known = [...owners.keys()];

          throw new Error(
            `set_layer_parameter: no parameter '${parameter}' in this frame; ${
              known.length === 0 ? "no layer has parameters yet - add some with add_layer_parameters" : `declared ids: ${known.join(", ")}`
            }`,
          );
        }

        requireTarget(ownerId, "set_layer_parameter");
        assertUnlockedTarget(ownerId);
        const commit = submit(baseRevision, [{ type: "set_parameter", layerId: ownerId, parameterId: parameter, value }], operationId);

        return Promise.resolve(finish("set_layer_parameter", startedAt, operationId, "parameter", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("set_layer_parameter", startedAt, error));
      }
    };
  }
}
