import type { DocumentToolExecutionHooks } from "../Interfaces/DocumentToolExecutionHooks";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import { MutationOperationId } from "./MutationOperationId";

export class MutationInputEnricher
{
  static enrich(definition: NoSvgBoundTool, input: unknown, hooks: DocumentToolExecutionHooks): unknown
  {
    if (definition.kind !== "mutation" || typeof input !== "object" || input === null || Array.isArray(input)) {
      return input;
    }

    const record: Record<string, unknown> = definition.completeInput?.({ ...input }) ?? { ...input };

    if (record["baseRevision"] === undefined && hooks.currentRevision !== undefined) {
      record["baseRevision"] = hooks.currentRevision(record);
    }

    if (record["operationId"] === undefined) {
      record["operationId"] = MutationOperationId.derive(definition.name, record);
    }

    return record;
  }
}
