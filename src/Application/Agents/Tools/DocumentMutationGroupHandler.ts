import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import { SemanticVisibility } from "@/Domain/Layers/Models/SemanticVisibility";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationIdSlug } from "../Models/MutationIdSlug";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationGroupHandler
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
      const layerIds = [...(input["layerIds"] as readonly string[])].sort();
      const name = (input["name"] as string | undefined) ?? "Group";
      const groupIdInput = input["groupId"] as string | undefined;
      const fingerprintPayload = { layerIds, name, groupId: groupIdInput };

      const replay = checkReplay("group_layers", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("group_layers", startedAt, operationId, replay.replay));
        }

        report("group_layers", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork, manifest } = engine.treeState();

        for (const id of layerIds) {
          if (SvgNavigation.resolveTarget(artwork, id) === undefined) {
            throw new Error(`group_layers: layer '${id}' does not exist`);
          }
        }

        const byPath = new Map(layerIds.map((id) => [id, SvgNavigation.resolveTarget(artwork, id)!.path.join(".")]));
        const ordered = [...layerIds].sort((left, right) => byPath.get(left)! < byPath.get(right)! ? -1 : 1);
        const selected = new Set(ordered);

        const normalized = ordered.filter((id) => {
          const ancestors = SemanticVisibility.managedAncestorIds(artwork, SvgNavigation.resolveTarget(artwork, id)!.path);

          return !ancestors.some((ancestor) => selected.has(ancestor));
        });

        if (normalized.length === 0) {
          throw new Error("group_layers: no groupable layers after selection normalization");
        }

        for (const id of normalized) {
          if (manifest.layers[id]?.locked === true) {
            throw new LayerLockedError(id);
          }

          const resolved = SvgNavigation.resolveTarget(artwork, id);

          if (resolved !== undefined) {
            for (const childId of ElementIdCollector.collectManagedIds(resolved.node)) {
              if (childId !== id && manifest.layers[childId]?.locked === true) {
                throw new LayerLockedError(childId);
              }
            }
          }
        }

        let groupId: string;

        if (groupIdInput !== undefined) {
          if (!SvgNavigation.isManagedId(groupIdInput)) {
            throw new Error(`group_layers: groupId '${groupIdInput}' is not a valid managed id`);
          }

          if (
            SvgNavigation.resolveTarget(artwork, groupIdInput) !== undefined
            || manifest.layers[groupIdInput] !== undefined
          ) {
            throw new Error(`group_layers: groupId '${groupIdInput}' already exists`);
          }

          groupId = groupIdInput;
        } else {
          groupId = SubtreeIdDuplicator.uniqueIdInTree(artwork, MutationIdSlug.slug(name));
        }

        const commit = submit(baseRevision, [{ type: "group", childIds: normalized, groupId, groupName: name }], operationId);

        return Promise.resolve(finish("group_layers", startedAt, operationId, "group", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("group_layers", startedAt, error));
      }
    };
  }
}
