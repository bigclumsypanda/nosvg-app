import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { DuplicatedLayerMetadata } from "../Models/DuplicatedLayerMetadata";
import { LayerCopyPlanner } from "../Models/LayerCopyPlanner";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationIdSlug } from "../Models/MutationIdSlug";
import { RequestedParentIdNormalizer } from "../Models/RequestedParentIdNormalizer";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import { DocumentMutationRuntime } from "./DocumentMutationRuntime";

// With move, the source is deleted only after the copy commits, so a failed copy never loses the original.
export class CrossFrameLayerCopyHandler
{
  static create(engines: { readonly source: TransactionEngine; readonly target: TransactionEngine }): NoSvgToolHandler
  {
    const runtime = DocumentMutationRuntime.create({ engine: engines.target });
    const { now, report, checkReplay, finish, replayStored, submit, domainFailure } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const targetFrameId = input["targetFrameId"] as string;
      const parentId = RequestedParentIdNormalizer.normalize(input["parentId"]) ?? BASE_LAYER_ID;
      const position = input["position"] as number | undefined;
      const name = input["name"] as string | undefined;
      const move = input["move"] === true;
      const fingerprintPayload = { layerId, targetFrameId, parentId, position, name, move };

      const replay = checkReplay("duplicate_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("duplicate_layer", startedAt, operationId, replay.replay));
        }

        report("duplicate_layer", startedAt, engines.target.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const source = engines.source.treeState();
        const target = engines.target.treeState();

        const isScene = layerId === BASE_LAYER_ID;

        if (isScene && move) {
          throw new Error('duplicate_layer: a whole frame (layerId "base") can only be copied, not moved');
        }

        const rootName = name ?? source.manifest.layers[layerId]?.name ?? layerId;

        const resolvedParentId = SvgNavigation.resolveTarget(target.artwork, parentId) === undefined ? BASE_LAYER_ID : parentId;
        const plan = LayerCopyPlanner.plan({ source: source.artwork, target: target.artwork, layerId, rootId: MutationIdSlug.slug(rootName) });

        const operations: DocumentOperation[] = [
          { type: "add_subtree", parentId: resolvedParentId, index: position ?? null, subtreeXml: plan.subtreeXml },
          ...DuplicatedLayerMetadata.operations({
            manifest: source.manifest,
            scope: target.manifest,
            renames: plan.renames,
            rootSourceId: layerId,
            ...(name === undefined && !isScene ? {} : { rootName }),
          }),
        ];

        if (isScene) {
          operations.push({ type: "ungroup", groupId: plan.newRootId });
        }

        const commit = submit(baseRevision, operations, operationId);
        const warnings: { readonly code: string; readonly message: string }[] = plan.warnings.map((warning) => ({ code: warning.code, message: warning.message }));

        if (move) {
          warnings.push(...CrossFrameLayerCopyHandler.removeSource(engines.source, layerId, operationId));
        }

        return Promise.resolve(finish("duplicate_layer", startedAt, operationId, "duplicate", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("duplicate_layer", startedAt, error));
      }
    };
  }

  private static removeSource(engine: TransactionEngine, layerId: string, operationId: string): readonly { readonly code: string; readonly message: string }[]
  {
    try {
      engine.submit({
        source: "ai",
        baseRevision: engine.revision,
        operations: [{ type: "delete_subtree", targetId: layerId }],
        idempotencyId: `${operationId}-move`,
        label: `ai:${operationId}-move`,
      });

      return [];
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";

      return [{
        code: "duplicate.source_not_removed",
        message: `the copy landed but '${layerId}' could not be removed from the source frame: ${reason}`,
      }];
    }
  }
}
