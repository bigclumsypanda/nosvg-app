import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { TransformSelectionTarget } from "@/Domain/Geometry/Interfaces/TransformSelectionTarget";
import { LayerAlignmentPlanner } from "@/Domain/Geometry/Models/LayerAlignmentPlanner";
import type { AlignmentMode } from "@/Domain/Geometry/Types/AlignmentMode";
import type { DistributionAxis } from "@/Domain/Geometry/Types/DistributionAxis";
import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { AlignmentReferenceResolver } from "../Models/AlignmentReferenceResolver";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationResultCompactor } from "../Models/MutationResultCompactor";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationAlignHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerIds = input["layerIds"] as readonly string[];
      const align = input["align"] as AlignmentMode | undefined;
      const distribute = input["distribute"] as DistributionAxis | undefined;
      const relativeTo = (input["relativeTo"] as string | undefined) ?? "selection";
      const fingerprintPayload = { layerIds: [...layerIds], align, distribute, relativeTo };

      const replay = checkReplay("align_layers", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("align_layers", startedAt, operationId, replay.replay));
        }

        report("align_layers", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork, manifest } = engine.treeState();
        const targets = DocumentMutationAlignHandler.targets(artwork, manifest, layerIds);
        const reference = AlignmentReferenceResolver.resolve({ tree: artwork, manifest, targets, relativeTo });

        const plan = LayerAlignmentPlanner.plan(artwork, {
          targets,
          reference,
          ...(align === undefined ? {} : { align }),
          ...(distribute === undefined ? {} : { distribute }),
        });

        const warnings = plan.unmeasuredIds.map((id) => ({
          code: "align.unmeasurable",
          message: `layer '${id}' paints nothing measurable and was left in place`,
        }));

        if (plan.operations.length === 0) {
          report("align_layers", startedAt, engine.revision);

          return Promise.resolve({
            ok: true as const,
            summary: `the layers already satisfy the requested alignment (revision ${engine.revision})`,
            previousRevision: baseRevision,
            revision: engine.revision,
            data: MutationResultCompactor.compact({
              toolName: "align_layers",
              operationId,
              changeType: "transform",
              affectedIds: [],
              warnings,
              revision: engine.revision,
              deduplicated: false,
            }),
          });
        }

        const commit = submit(baseRevision, plan.operations, operationId);

        return Promise.resolve(finish("align_layers", startedAt, operationId, "transform", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("align_layers", startedAt, error));
      }
    };
  }

  private static targets(artwork: SvgTree, manifest: NoSvgManifest, layerIds: readonly string[]): readonly TransformSelectionTarget[]
  {
    const targets: TransformSelectionTarget[] = [];

    for (const id of layerIds) {
      const resolved = SvgNavigation.resolveTarget(artwork, id);

      if (resolved === undefined) {
        throw new Error(`align_layers: layer '${id}' does not exist`);
      }

      if (manifest.layers[id]?.locked === true) {
        throw new LayerLockedError(id);
      }

      targets.push({ id, path: resolved.path, locked: false });
    }

    return targets;
  }
}
