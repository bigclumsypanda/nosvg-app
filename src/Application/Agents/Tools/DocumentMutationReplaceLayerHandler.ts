import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationSubtreeBuilder } from "../Models/MutationSubtreeBuilder";
import { ArtworkAttributeEditor } from "../Parameters/Models/ArtworkAttributeEditor";
import { ParameterExpansionWarnings } from "../Parameters/Models/ParameterExpansionWarnings";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationReplaceLayerHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const {
      engine,
      now,
      report,
      previewWarnings,
      checkReplay,
      finish,
      replayStored,
      submit,
      domainFailure,
      requireTarget,
      assertUnlockedTarget,
      assertSubtreeUnlocked,
      expandParameters,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const svg = input["svg"] as string;
      const parameters = input["parameters"] as readonly unknown[] | undefined;
      const fingerprintPayload = { layerId, svg, parameters };

      const replay = checkReplay("replace_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("replace_layer", startedAt, operationId, replay.replay));
        }

        report("replace_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "replace_layer");
        assertUnlockedTarget(layerId);
        assertSubtreeUnlocked(layerId);
        const { artwork } = engine.treeState();
        const oldNode = SvgNavigation.resolveTarget(artwork, layerId)?.node;
        const root = MutationSubtreeBuilder.forceFragmentRootId(svg, layerId, "replace_layer");
        const reconciled = SubtreeIdReconciler.reconcile(artwork, root, oldNode);
        const expansion = parameters === undefined ? null : expandParameters({ entries: parameters, layerId, root: reconciled, rootAliases: MutationSubtreeBuilder.fragmentRootIds(svg) });
        const subtreeXml = SvgSerializer.toXml(expansion === null ? reconciled : ArtworkAttributeEditor.apply(reconciled, expansion.edits));
        const warnings = [...ParameterExpansionWarnings.from(expansion), ...previewWarnings(subtreeXml, true)];

        const operations: DocumentOperation[] = [
          { type: "replace_subtree", targetId: layerId, subtreeXml },
        ];

        if (expansion !== null) {
          operations.push({ type: "set_parameter_definitions", layerId, parameters: expansion.parameters });
        }

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("replace_layer", startedAt, operationId, "replace", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("replace_layer", startedAt, error));
      }
    };
  }
}
