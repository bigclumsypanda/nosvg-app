import { DEFINITION_ID_PREFIXES, LINEAR_DEFAULTS, RADIAL_DEFAULTS } from "../Config/SvgDefinitionToolConfig";
import type { GradientDefinitionRequest } from "../Interfaces/GradientDefinitionRequest";
import type { GradientStop } from "../Interfaces/GradientStop";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { DefinitionIdWarnings } from "../Models/DefinitionIdWarnings";
import { GradientStopReader } from "../Models/GradientStopReader";
import { MutationFailures } from "../Models/MutationFailures";
import { SvgDefinitionBuilder } from "../Models/SvgDefinitionBuilder";
import { SvgDefinitionCommitPlanner } from "../Models/SvgDefinitionCommitPlanner";
import type { DefinitionUnits } from "../Types/DefinitionUnits";
import type { GradientKind } from "../Types/GradientKind";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationDefineGradientHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure, previewWarnings } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const kind = input["kind"] as GradientKind;
      const requestedId = input["id"] as string | undefined;
      const units = (input["units"] as DefinitionUnits | undefined) ?? "objectBoundingBox";
      const transform = input["transform"] as string | undefined;
      const fingerprintPayload = { kind, id: requestedId, units, transform, stops: input["stops"] };

      const replay = checkReplay("define_gradient", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("define_gradient", startedAt, operationId, replay.replay));
        }

        report("define_gradient", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const { artwork } = engine.treeState();
        const stops = GradientStopReader.read(input["stops"]);
        const id = SvgDefinitionCommitPlanner.claimId(artwork, requestedId, DEFINITION_ID_PREFIXES[kind]);

        const request: GradientDefinitionRequest = {
          id,
          kind,
          stops,
          units,
          coordinates: DocumentMutationDefineGradientHandler.coordinates(kind, input),
          ...(transform === undefined ? {} : { transform }),
        };

        const element = SvgDefinitionBuilder.gradient(request);
        const operations = SvgDefinitionCommitPlanner.operations(artwork, element);
        const added = operations.find((operation) => operation.type === "add_subtree");

        const warnings = [
          ...(added === undefined ? [] : previewWarnings(added.subtreeXml, true)),
          ...DefinitionIdWarnings.reassigned(requestedId, id),
          ...DocumentMutationDefineGradientHandler.usageHint(id, stops),
        ];

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("define_gradient", startedAt, operationId, "define", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("define_gradient", startedAt, error));
      }
    };
  }

  private static coordinates(kind: GradientKind, input: Record<string, unknown>): Readonly<Record<string, number>>
  {
    const defaults = kind === "linear" ? LINEAR_DEFAULTS : RADIAL_DEFAULTS;
    const coordinates: Record<string, number> = { ...defaults };

    for (const name of Object.keys(defaults)) {
      const value = input[name];

      if (typeof value === "number" && Number.isFinite(value)) {
        coordinates[name] = value;
      }
    }

    if (kind === "radial") {
      for (const name of ["fx", "fy"] as const) {
        const value = input[name];

        if (typeof value === "number" && Number.isFinite(value)) {
          coordinates[name] = value;
        }
      }
    }

    return coordinates;
  }

  private static usageHint(id: string, stops: readonly GradientStop[]): readonly { readonly code: string; readonly message: string }[]
  {
    return [{
      code: "definition.usage",
      message: `paint with it via update_layer_attributes {"fill": "url(#${id})"} (${stops.length} stops)`,
    }];
  }
}
