import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import { MutationFailures } from "../Models/MutationFailures";
import { ViewBoxSettingParser } from "../Models/ViewBoxSettingParser";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentMutationSettingsHandler
{
  static create(runtime: MutationRuntime): NoSvgToolHandler
  {
    const { engine, now, report, checkReplay, finish, replayStored, submit, domainFailure } = runtime;

    return (input) => {
      const startedAt = now();
      const operationId = input["operationId"] as string;
      const baseRevision = input["baseRevision"] as number;
      const title = input["title"] as string | undefined;
      const width = input["width"] as number | undefined;
      const height = input["height"] as number | undefined;
      const viewBox = input["viewBox"] as string | undefined;
      const fingerprintPayload = { title, width, height, viewBox };

      const replay = checkReplay("set_document_settings", operationId, fingerprintPayload);

      if (replay !== null) {
        if ("replay" in replay) {
          return Promise.resolve(replayStored("set_document_settings", startedAt, operationId, replay.replay));
        }

        report("set_document_settings", startedAt, engine.revision);

        return Promise.resolve(MutationFailures.mutationError(replay.conflict));
      }

      try {
        const operations: DocumentOperation[] = [];

        const canvas: {
          width?: number;
          height?: number;
          viewBox?: { minX: number; minY: number; width: number; height: number };
        } = {};

        if (width !== undefined) {
          canvas.width = width;
        }

        if (height !== undefined) {
          canvas.height = height;
        }

        if (viewBox !== undefined) {
          canvas.viewBox = ViewBoxSettingParser.parse(viewBox);
        }

        if (
          canvas.width !== undefined
          || canvas.height !== undefined
          || canvas.viewBox !== undefined
        ) {
          operations.push({ type: "set_canvas", canvas });
        }

        if (title !== undefined) {
          operations.push({ type: "set_document_name", name: title });
        }

        const commit = submit(baseRevision, operations, operationId);

        return Promise.resolve(finish("set_document_settings", startedAt, operationId, "document_settings", commit, baseRevision, [], fingerprintPayload));
      } catch (error) {
        return Promise.resolve(domainFailure("set_document_settings", startedAt, error));
      }
    };
  }
}
