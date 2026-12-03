import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import type { ParameterHost } from "../Parameters/Interfaces/ParameterHost";
import { ParameterBindingPruner } from "../Parameters/Models/ParameterBindingPruner";
import { ParameterExpansionWarnings } from "../Parameters/Models/ParameterExpansionWarnings";
import { ParameterHostResolver } from "../Parameters/Models/ParameterHostResolver";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationAddParametersHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure, assertUnlockedTarget, expandParameters } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const parameters = (input["parameters"] as readonly unknown[] | undefined) ?? [];
      const remove = (input["remove"] as readonly string[] | undefined) ?? [];
      const fingerprintPayload = { layerId, parameters, remove };

      const replay = checkReplay("add_layer_parameters", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("add_layer_parameters", startedAt, operationId, replay.replay));
        }

        report("add_layer_parameters", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork, manifest } = engine.treeState();
        const host = DocumentMutationAddParametersHandler.host(ParameterHostResolver.resolve(artwork, layerId), layerId);

        assertUnlockedTarget(host.layerId);

        const entries = DocumentMutationAddParametersHandler.defaultElement(parameters, host.shapeId ?? "self");
        const expansion = expandParameters({ entries, layerId: host.layerId, root: host.root, rootAliases: [] });
        const stored = manifest.layers[host.layerId]?.params ?? [];
        const layerNode = SvgNavigation.findByManagedId(artwork, host.layerId)?.node;
        const pruned = layerNode === undefined ? null : ParameterBindingPruner.prune(layerNode, stored);
        const existing = pruned?.parameters ?? stored;
        const warnings = [...ParameterExpansionWarnings.from(expansion), ...(pruned === null ? [] : ParameterBindingPruner.warnings(pruned))];
        const merged = DocumentMutationAddParametersHandler.merge(existing, expansion.parameters, new Set(remove));

        if (expansion.parameters.length === 0 && merged.length === existing.length && pruned === null) {
          throw new Error(DocumentMutationAddParametersHandler.nothingToChange(host.layerId, existing, remove, warnings));
        }

        const operations: DocumentOperation[] = [
          ...expansion.edits.map((edit): DocumentOperation => ({ type: "set_property", targetId: edit.element, attribute: edit.attribute, value: edit.value })),
          { type: "set_parameter_definitions", layerId: host.layerId, parameters: merged },
        ];

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("add_layer_parameters", startedAt, operationId, "parameter", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("add_layer_parameters", startedAt, error));
      }
    };
  }

  private static host(host: ParameterHost | null, layerId: string): ParameterHost
  {
    if (host === null) {
      throw new Error(`add_layer_parameters: layer '${layerId}' does not exist`);
    }

    return host;
  }

  private static defaultElement(parameters: readonly unknown[], element: string): readonly unknown[]
  {
    return parameters.map((entry) => {
      const isRecord = typeof entry === "object" && entry !== null;
      const hasElement = isRecord && ("element" in entry || "elements" in entry || "bindings" in entry);

      return isRecord && !hasElement ? { ...entry, element } : entry;
    });
  }

  private static nothingToChange(layerId: string, existing: readonly ParameterDef[], remove: readonly string[], warnings: readonly { readonly message: string }[]): string
  {
    const ids = existing.map((parameter) => parameter.id);
    const missing = remove.filter((id) => !ids.includes(id));
    const reasons = warnings.map((warning) => warning.message);

    if (missing.length > 0) {
      reasons.unshift(`layer '${layerId}' has no parameter ${missing.join(", ")}; its parameters: ${ids.length === 0 ? "none" : ids.join(", ")}`);
    }

    return `add_layer_parameters: nothing to change. ${reasons.join(" ")}`.trim();
  }

  private static merge(existing: readonly ParameterDef[], added: readonly ParameterDef[], removed: ReadonlySet<string>): readonly ParameterDef[]
  {
    const addedById = new Map(added.map((parameter) => [parameter.id, parameter]));
    const kept = existing.filter((parameter) => !removed.has(parameter.id)).map((parameter) => addedById.get(parameter.id) ?? parameter);
    const keptIds = new Set(kept.map((parameter) => parameter.id));

    return [...kept, ...added.filter((parameter) => !keptIds.has(parameter.id))];
  }
}
