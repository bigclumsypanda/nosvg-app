import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { LayerShapeEditor } from "../Models/LayerShapeEditor";
import { LayerShapeThickness } from "../Models/LayerShapeThickness";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationSubtreeBuilder } from "../Models/MutationSubtreeBuilder";
import { ParameterBindingPruner } from "../Parameters/Models/ParameterBindingPruner";
import { ParameterColorAdoption } from "../Parameters/Models/ParameterColorAdoption";
import type { LayerShapeChange } from "../Types/LayerShapeChange";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationEditShapesHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, previewWarnings, checkReplay, finish, replayStored, submit, domainFailure, requireTarget, assertUnlockedTarget, assertSubtreeUnlocked } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const changes = input["changes"] as readonly LayerShapeChange[];
      const fingerprintPayload = { layerId, changes };

      const replay = checkReplay("edit_layer_shapes", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("edit_layer_shapes", startedAt, operationId, replay.replay));
        }

        report("edit_layer_shapes", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "edit_layer_shapes");
        assertUnlockedTarget(layerId);
        assertSubtreeUnlocked(layerId);

        const { artwork } = engine.treeState();
        const layer = SvgNavigation.findByManagedId(artwork, layerId);

        if (layer === undefined) {
          throw new Error(`edit_layer_shapes: layer '${layerId}' not found`);
        }

        const edited = LayerShapeEditor.applyKeepingValid(layer.node, changes);

        if (edited.notApplied.length === changes.length) {
          throw new Error(edited.notApplied.map((skipped) => skipped.reason).join("; "));
        }

        const root = MutationSubtreeBuilder.forceRootManagedId(edited.root, layerId);
        const reconciled = SubtreeIdReconciler.reconcile(artwork, root, layer.node);
        const subtreeXml = SvgSerializer.toXml(reconciled);
        const pruned = ParameterBindingPruner.prune(reconciled, engine.manifest.layers[layerId]?.params ?? []);
        const applied = changes.filter((_, index) => !edited.notApplied.some((skipped) => skipped.index === index));
        const adopted = ParameterColorAdoption.adopt(reconciled, pruned?.parameters ?? engine.manifest.layers[layerId]?.params ?? [], applied);
        const parameters = adopted?.parameters ?? pruned?.parameters;
        const operations: DocumentOperation[] = [{ type: "replace_subtree", targetId: layerId, subtreeXml }];

        if (parameters !== undefined) {
          operations.push({ type: "set_parameter_definitions", layerId, parameters });
        }

        const commit = submit(baseRevision, operations, operationId);

        const warnings = [
          ...previewWarnings(subtreeXml, true),
          ...(pruned === null ? [] : ParameterBindingPruner.warnings(pruned)),
          ...(adopted === null ? [] : [ParameterColorAdoption.warning(adopted.bound)]),
          ...[LayerShapeThickness.note(layer.node, reconciled, applied)].filter((note) => note !== null),
        ];

        return Promise.resolve(finish("edit_layer_shapes", startedAt, operationId, "replace", commit, baseRevision, warnings, fingerprintPayload, edited.notApplied));
      } catch (error) {
        return Promise.resolve(domainFailure("edit_layer_shapes", startedAt, error));
      }
    };
  }
}
