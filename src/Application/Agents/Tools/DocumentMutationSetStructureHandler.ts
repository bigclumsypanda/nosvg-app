import { ReparentValidator } from "@/Domain/Layers/Models/ReparentValidator";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { LayerSortingInput } from "../Models/LayerSortingInput";
import { MutationFailures } from "../Models/MutationFailures";
import { RequestedParentIdNormalizer } from "../Models/RequestedParentIdNormalizer";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationSetStructureHandler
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
      sortingLayers,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const name = input["name"] as string | undefined;
      const rawParentId = input["parentId"] as string | null | undefined;
      const parentId = typeof rawParentId === "string" ? RequestedParentIdNormalizer.normalize(rawParentId) : rawParentId;
      const position = input["position"] as number | undefined;
      const visible = input["visible"] as boolean | undefined;
      const locked = input["locked"] as boolean | undefined;

      // stableStringify maps undefined and null alike; hasParentId keeps rename-only apart from move-to-root.
      const fingerprintPayload = {
        layerId,
        name,
        parentId,
        position,
        visible,
        locked,
        hasParentId: parentId !== undefined,
        ...LayerSortingInput.fingerprint(input),
      };

      const replay = checkReplay("set_layer_structure", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("set_layer_structure", startedAt, operationId, replay.replay));
        }

        report("set_layer_structure", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "set_layer_structure");
        const operations: DocumentOperation[] = [];

        if (parentId !== undefined || position !== undefined) {
          const newParentId = parentId ?? null;

          if (
            newParentId !== null
            && SvgNavigation.resolveTarget(engine.treeState().artwork, newParentId) === undefined
          ) {
            throw new Error(`set_layer_structure: parent '${newParentId}' does not exist`);
          }

          assertUnlockedTarget(layerId);
          assertSubtreeUnlocked(layerId);

          if (newParentId !== null) {
            assertUnlockedTarget(newParentId);
          }

          const projected = SemanticTreeProjector.project(engine.treeState());
          const validation = ReparentValidator.validate(projected, [layerId], newParentId);

          if (!validation.allowed) {
            if (validation.reason === "cycle") {
              throw new Error("set_layer_structure: cannot move a layer into itself or its own descendant");
            }

            if (validation.reason === "missing-parent") {
              throw new Error(`set_layer_structure: parent '${newParentId}' does not exist`);
            }

            throw new Error(`set_layer_structure: move is not allowed (${validation.reason})`);
          }

          operations.push({
            type: "reparent",
            targetId: layerId,
            newParentId,
            index: position ?? null,
          });
        }

        if (name !== undefined) {
          operations.push({ type: "rename_layer", layerId, name });
        }

        if (visible !== undefined) {
          operations.push({ type: "set_visibility", targetId: layerId, visible });
        }

        if (locked !== undefined) {
          operations.push({ type: "set_locked", layerId, locked });
        }

        const sorting = LayerSortingInput.operation(layerId, input, sortingLayers());

        if (sorting !== null) {
          operations.push(sorting);
        }

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("set_layer_structure", startedAt, operationId, "structure", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("set_layer_structure", startedAt, error));
      }
    };
  }
}
