import { DEFINITION_ID_PREFIXES, SHADOW_REGION, SVG_DEFINITION_CONFIG } from "../Config/SvgDefinitionToolConfig";
import type { FilterDefinitionRequest } from "../Interfaces/FilterDefinitionRequest";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { DefinitionIdWarnings } from "../Models/DefinitionIdWarnings";
import { MutationFailures } from "../Models/MutationFailures";
import { SvgDefinitionBuilder } from "../Models/SvgDefinitionBuilder";
import { SvgDefinitionCommitPlanner } from "../Models/SvgDefinitionCommitPlanner";
import { ParameterColorNormalizer } from "../Parameters/Models/ParameterColorNormalizer";
import type { FilterKind } from "../Types/FilterKind";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationDefineFilterHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const kind = input["kind"] as FilterKind;
      const requestedId = input["id"] as string | undefined;

      const fingerprintPayload = {
        kind,
        id: requestedId,
        blur: input["blur"],
        dx: input["dx"],
        dy: input["dy"],
        color: input["color"],
        opacity: input["opacity"],
      };

      const replay = checkReplay("define_filter", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("define_filter", startedAt, operationId, replay.replay));
        }

        report("define_filter", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork } = engine.treeState();
        const id = SvgDefinitionCommitPlanner.claimId(artwork, requestedId, DEFINITION_ID_PREFIXES[kind]);
        const request = DocumentMutationDefineFilterHandler.request(id, kind, input);
        const operations = SvgDefinitionCommitPlanner.operations(artwork, SvgDefinitionBuilder.filter(request));
        const commit = submit(baseRevision, operations, operationId);

        const warnings = [
          ...DefinitionIdWarnings.reassigned(requestedId, id),
          {
            code: "definition.usage",
            message: `apply it via update_layer_attributes {"filter": "url(#${id})"} on the layer or shape`,
          },
        ];

        return Promise.resolve(finish("define_filter", startedAt, operationId, "define", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("define_filter", startedAt, error));
      }
    };
  }

  private static request(id: string, kind: FilterKind, input: Record<string, unknown>): FilterDefinitionRequest
  {
    const blur = DocumentMutationDefineFilterHandler.bounded(input["blur"], "blur", 0, SVG_DEFINITION_CONFIG.maxBlur) ?? (kind === "blur" ? 4 : 3);

    if (kind === "blur") {
      return { id, kind, blur };
    }

    const { maxOffset } = SVG_DEFINITION_CONFIG;

    const offset = {
      x: DocumentMutationDefineFilterHandler.bounded(input["dx"], "dx", -maxOffset, maxOffset) ?? 0,
      y: DocumentMutationDefineFilterHandler.bounded(input["dy"], "dy", -maxOffset, maxOffset) ?? 4,
    };

    const opacity = DocumentMutationDefineFilterHandler.bounded(input["opacity"], "opacity", 0, 1) ?? 0.35;

    return {
      id,
      kind,
      blur,
      offset,
      color: DocumentMutationDefineFilterHandler.color(input["color"]),
      opacity,
      region: SHADOW_REGION,
    };
  }

  private static bounded(value: unknown, field: string, min: number, max: number): number | undefined
  {
    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error(`define_filter: ${field} must be a number between ${min} and ${max}`);
    }

    return value;
  }

  private static color(value: unknown): string
  {
    if (value === undefined) {
      return "#000000";
    }

    if (typeof value !== "string") {
      throw new Error("define_filter: color must be a color string");
    }

    const normalized = ParameterColorNormalizer.normalize(value);

    if (normalized === null) {
      throw new Error(`define_filter: color '${value}' is not a plain color`);
    }

    return normalized;
  }
}
