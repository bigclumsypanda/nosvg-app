import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { DuplicatedLayerMetadata } from "../Models/DuplicatedLayerMetadata";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationIdSlug } from "../Models/MutationIdSlug";
import { RequestedParentIdNormalizer } from "../Models/RequestedParentIdNormalizer";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationDuplicateHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure, assertSubtreeUnlocked } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const requestedParent = RequestedParentIdNormalizer.normalize(input["parentId"]);
      const hasParent = input["parentId"] !== undefined;
      const position = input["position"] as number | undefined;
      const name = input["name"] as string | undefined;
      const fingerprintPayload = { layerId, parentId: requestedParent, hasParent, position, name };

      const replay = checkReplay("duplicate_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("duplicate_layer", startedAt, operationId, replay.replay));
        }

        report("duplicate_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork, manifest } = engine.treeState();
        const resolved = SvgNavigation.resolveTarget(artwork, layerId);

        if (resolved === undefined) {
          throw new Error(`duplicate_layer: layer '${layerId}' does not exist`);
        }

        if (layerId === BASE_LAYER_ID) {
          throw new Error("duplicate_layer: the Base layer is the whole frame; copy its layers into another frame with targetFrameId");
        }

        if (input["move"] === true) {
          throw new Error("duplicate_layer: move only applies to a copy into another frame; to move a layer inside this frame use set_layer_structure with parentId");
        }

        assertSubtreeUnlocked(layerId);
        const sourceName = manifest.layers[layerId]?.name ?? layerId;
        const copyName = name ?? `${sourceName} copy`;
        const newId = SubtreeIdDuplicator.uniqueIdInTree(artwork, MutationIdSlug.slug(copyName));
        const { renames } = SubtreeIdDuplicator.duplicate(artwork, resolved.path, newId);

        const operations: DocumentOperation[] = [
          {
            type: "duplicate_layer",
            sourceId: layerId,
            newId,
            ...(hasParent || position === undefined ? {} : { index: position }),
          },
          ...DuplicatedLayerMetadata.operations({ manifest, scope: manifest, renames, rootName: copyName, rootSourceId: layerId }),
        ];

        if (hasParent) {
          const parentId = requestedParent ?? BASE_LAYER_ID;
          const resolvedParentId = SvgNavigation.resolveTarget(artwork, parentId) === undefined ? BASE_LAYER_ID : parentId;
          operations.push({ type: "reparent", targetId: newId, newParentId: resolvedParentId, index: position ?? null });
        }

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("duplicate_layer", startedAt, operationId, "duplicate", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("duplicate_layer", startedAt, error));
      }
    };
  }
}
