import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import { ALLOWED_ATTRIBUTES } from "@/Domain/Transactions/Operations/Config/AllowedAttributes";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { InheritedAttributeOverrides } from "../Models/InheritedAttributeOverrides";
import { MutationFailures } from "../Models/MutationFailures";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationUpdateAttributesHandler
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
      requireTarget,
      assertUnlockedTarget,
    } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const layerId = input["layerId"] as string;
      const attributes = input["attributes"] as Record<string, string | null> | undefined;
      const transform = input["transform"] as string | undefined;
      const fingerprintPayload = { layerId, attributes, transform };

      const replay = checkReplay("update_layer_attributes", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("update_layer_attributes", startedAt, operationId, replay.replay));
        }

        report("update_layer_attributes", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        requireTarget(layerId, "update_layer_attributes");
        assertUnlockedTarget(layerId);
        const operations: DocumentOperation[] = [];

        if (attributes !== undefined) {
          for (const [attribute, value] of Object.entries(attributes)) {
            if (!ALLOWED_ATTRIBUTES.has(attribute)) {
              throw new Error(
                `update_layer_attributes: attribute '${attribute}' is not allowlisted; `
                  + `use one of the presentation/geometry attributes or replace_layer for structural changes`,
              );
            }

            operations.push({ type: "set_property", targetId: layerId, attribute, value });
          }
        }

        if (transform !== undefined) {
          operations.push({ type: "set_transform", targetId: layerId, transform });
        }

        const overridden = DocumentMutationUpdateAttributesHandler.overrideWarnings(runtime, layerId, attributes);
        const commit = submit(baseRevision, operations, operationId);

        const warnings = [
          ...overridden,
          ...(transform === undefined ? [] : DocumentMutationUpdateAttributesHandler.outsideFrame(runtime, layerId)),
          ...(transform === undefined ? [] : DocumentMutationUpdateAttributesHandler.scaledLines(layerId, transform)),
        ];

        return Promise.resolve(finish("update_layer_attributes", startedAt, operationId, "attributes", commit, baseRevision, warnings, fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("update_layer_attributes", startedAt, error));
      }
    };
  }

  private static outsideFrame(runtime: MutationRuntime, targetId: string): readonly { readonly code: string; readonly message: string }[]
  {
    const { artwork, manifest } = runtime.engine.treeState();
    const target = SvgNavigation.resolveTarget(artwork, targetId);
    const bounds = target === undefined ? null : BoundsMeasure.forPath(artwork, target.path).bounds;
    const frame = manifest.canvas.viewBox;
    const margin = 1;

    if (bounds === null) {
      return [];
    }

    const right = frame.minX + frame.width;
    const bottom = frame.minY + frame.height;
    const outside = bounds.x < frame.minX - margin || bounds.y < frame.minY - margin || bounds.x + bounds.width > right + margin || bounds.y + bounds.height > bottom + margin;

    if (!outside) {
      return [];
    }

    const span = (from: number, to: number): string => `${Math.round(from)}..${Math.round(to)}`;
    const reach = `x ${span(bounds.x, bounds.x + bounds.width)}, y ${span(bounds.y, bounds.y + bounds.height)}`;

    return [{
      code: "outside-frame",
      message: `'${targetId}' now spans ${reach}, past the frame (${span(frame.minX, right)}, ${span(frame.minY, bottom)}), so part of it is cut off; move it, turn it less or enlarge the frame`,
    }];
  }

  private static scaledLines(targetId: string, transform: string): readonly { readonly code: string; readonly message: string }[]
  {
    let scale: number;

    try {
      const matrix = SvgTransformAttribute.parse(transform);

      scale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));
    } catch {
      return [];
    }

    if (!Number.isFinite(scale) || scale <= 0 || Math.abs(scale - 1) < 0.02) {
      return [];
    }

    const factor = Math.round((1 / scale - 1) * 100) / 100;

    return [{
      code: "lines-scaled",
      message: `'${targetId}' is drawn ${
        Math.round(scale * 100) / 100
      }× its size, and so are its lines; to keep their width, change them with edit_layer_shapes thickness by about ${factor} × their width (render_layer highlight reports it)`,
    }];
  }

  private static overrideWarnings(
    runtime: MutationRuntime,
    targetId: string,
    attributes: Readonly<Record<string, string | null>> | undefined,
  ): readonly { readonly code: string; readonly message: string }[]
  {
    const target = SvgNavigation.resolveTarget(runtime.engine.treeState().artwork, targetId);

    if (target === undefined || attributes === undefined) {
      return [];
    }

    const warnings: { code: string; message: string }[] = [];

    for (const [attribute, value] of Object.entries(attributes)) {
      const overriding = value === null ? [] : InheritedAttributeOverrides.find(target.node, attribute);

      if (overriding.length === 0) {
        continue;
      }

      warnings.push({
        code: "attribute-overridden",
        message: `shapes inside '${targetId}' set their own ${attribute} (${overriding.slice(0, 8).join(", ")}), so this change is not visible on them; `
          + `call update_layer_attributes with layerId set to those shape ids`,
      });
    }

    return warnings;
  }
}
