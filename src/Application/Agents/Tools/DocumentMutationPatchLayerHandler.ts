import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { DocumentReadCompactSvg } from "../Models/DocumentReadCompactSvg";
import { LayerFragmentPatcher } from "../Models/LayerFragmentPatcher";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationSubtreeBuilder } from "../Models/MutationSubtreeBuilder";
import type { LayerFragmentEdit } from "../Types/LayerFragmentEdit";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationPatchLayerHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, previewWarnings, checkReplay, finish, replayStored, submit, domainFailure, requireTarget, assertUnlockedTarget, assertSubtreeUnlocked } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const edits = input["edits"] as readonly LayerFragmentEdit[];
      const fingerprintPayload = { layerId, edits };

      const replay = checkReplay("patch_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("patch_layer", startedAt, operationId, replay.replay));
        }

        report("patch_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "patch_layer");
        assertUnlockedTarget(layerId);
        assertSubtreeUnlocked(layerId);

        const { artwork } = engine.treeState();
        const fragment = DocumentReadCompactSvg.fragment(artwork, layerId) ?? "";
        const oldNode = SvgNavigation.resolveTarget(artwork, layerId)?.node;
        const patched = LayerFragmentPatcher.applyKeepingValid(fragment, edits);

        if (patched.notApplied.length === edits.length) {
          throw new Error(patched.notApplied.map((skipped) => skipped.reason).join("; "));
        }

        const root = MutationSubtreeBuilder.forceFragmentRootId(patched.text, layerId, "patch_layer");
        const subtreeXml = SvgSerializer.toXml(SubtreeIdReconciler.reconcile(artwork, root, oldNode));

        const commit = submit(baseRevision, [{ type: "replace_subtree", targetId: layerId, subtreeXml }], operationId);

        return Promise.resolve(finish("patch_layer", startedAt, operationId, "replace", commit, baseRevision, previewWarnings(subtreeXml, true), fingerprintPayload, patched.notApplied));
      } catch (error) {
        return Promise.resolve(domainFailure("patch_layer", startedAt, error));
      }
    };
  }
}
