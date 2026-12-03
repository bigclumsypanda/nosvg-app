import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { LayerSortingInput } from "../Models/LayerSortingInput";
import { MutationFailures } from "../Models/MutationFailures";
import { MutationIdSlug } from "../Models/MutationIdSlug";
import { MutationSubtreeBuilder } from "../Models/MutationSubtreeBuilder";
import { RequestedParentIdNormalizer } from "../Models/RequestedParentIdNormalizer";
import type { ParameterExpansion } from "../Parameters/Interfaces/ParameterExpansion";
import { ArtworkAttributeEditor } from "../Parameters/Models/ArtworkAttributeEditor";
import { ParameterExpansionWarnings } from "../Parameters/Models/ParameterExpansionWarnings";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationCreateLayerHandler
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
      expandParameters,
      sortingLayers,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const name = input["name"] as string;
      const parentId = RequestedParentIdNormalizer.normalize(input["parentId"]) ?? BASE_LAYER_ID;
      const position = input["position"] as number | undefined;
      const svg = input["svg"] as string | undefined;
      const parameters = input["parameters"] as readonly unknown[] | undefined;
      const fingerprintPayload = { name, parentId, position, svg, parameters, ...LayerSortingInput.fingerprint(input) };

      const replay = checkReplay("create_layer", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("create_layer", startedAt, operationId, replay.replay));
        }

        report("create_layer", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork } = engine.treeState();
        const resolvedParentId = SvgNavigation.resolveTarget(artwork, parentId) === undefined ? BASE_LAYER_ID : parentId;

        if (engine.treeState().manifest.layers[resolvedParentId]?.locked === true) {
          throw new LayerLockedError(resolvedParentId);
        }

        const id = SubtreeIdDuplicator.uniqueIdInTree(artwork, MutationIdSlug.slug(name));

        if (!SvgNavigation.isManagedId(id)) {
          throw new Error(`create_layer: minted id '${id}' is invalid`);
        }

        let subtreeXml = `<g data-nosvg-id="${id}" id="${id}"></g>`;
        let expansion: ParameterExpansion | null = null;

        if (svg !== undefined) {
          const root: SvgElement = MutationSubtreeBuilder.forceFragmentRootId(svg, id, "create_layer");
          const reconciled = SubtreeIdReconciler.reconcile(artwork, root);
          expansion = parameters === undefined ? null : expandParameters({ entries: parameters, layerId: id, root: reconciled, rootAliases: MutationSubtreeBuilder.fragmentRootIds(svg) });
          subtreeXml = SvgSerializer.toXml(expansion === null ? reconciled : ArtworkAttributeEditor.apply(reconciled, expansion.edits));
        }

        const warnings = [
          ...ParameterExpansionWarnings.from(expansion),
          ...(svg !== undefined ? ParameterExpansionWarnings.missing(expansion, id) : []),
          ...(svg !== undefined ? previewWarnings(subtreeXml, true) : []),
        ];

        const operations: DocumentOperation[] = [
          { type: "add_subtree", parentId: resolvedParentId, index: position ?? null, subtreeXml },
          { type: "rename_layer", layerId: id, name },
        ];

        if (expansion !== null && expansion.parameters.length > 0) {
          operations.push({ type: "set_parameter_definitions", layerId: id, parameters: expansion.parameters });
        }

        const sorting = LayerSortingInput.operation(id, input, sortingLayers());

        if (sorting !== null) {
          operations.push(sorting);
        }

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("create_layer", startedAt, operationId, "create", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("create_layer", startedAt, error));
      }
    };
  }
}
