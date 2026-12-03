import { AbortSignalUnion } from "@/Shared/Lib/Models/AbortSignalUnion";

import type { DocumentToolExecutionHooks } from "../Interfaces/DocumentToolExecutionHooks";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgRecordedToolCall } from "../Interfaces/NoSvgRecordedToolCall";
import type { NoSvgToolExecutor } from "../Interfaces/NoSvgToolExecutor";
import { EmbeddedRasterVault } from "../Models/EmbeddedRasterVault";
import { MutationInputEnricher } from "../Models/MutationInputEnricher";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import type { NoSvgToolResultCategory } from "../Types/NoSvgToolResultCategory";
import { AgentToolAllowlist } from "./AgentToolAllowlist";
import { ToolIoSanitizer } from "./ToolIoSanitizer";
import { ToolReferencePreviewReader } from "./ToolReferencePreviewReader";

export class NoSvgToolExecutorFactory
{
  static create(definitions: readonly NoSvgBoundTool[], hooks: DocumentToolExecutionHooks): NoSvgToolExecutor
  {
    AgentToolAllowlist.assertNoForbidden(definitions.map((definition) => definition.name));
    const byName = new Map(definitions.map((definition) => [definition.name, definition]));
    const now = hooks.now ?? Date.now;
    const recorded: NoSvgRecordedToolCall[] = [];

    const record = (entry: NoSvgRecordedToolCall, stepNumber: number): void => {
      recorded.push(entry);
      hooks.onToolRecorded?.({ ...entry, stepNumber });
    };

    async function execute(name: string, input: unknown, toolCallId: string, signal?: AbortSignal): Promise<NoSvgToolOutcome>
    {
      const definition = byName.get(name);

      if (definition === undefined) {
        return { ok: false as const, error: `tool '${name}' is not registered` };
      }

      const base = hooks.createBase();
      const stepNumber = Math.max(1, hooks.getStepNumber());
      const startedAt = now();

      if (!hooks.isCurrent()) {
        return { ok: false as const, error: "agent context changed; result discarded" };
      }

      const restored = EmbeddedRasterVault.tryRestore(MutationInputEnricher.enrich(definition, input, hooks));

      if (!restored.ok) {
        return { ok: false as const, error: restored.error };
      }

      const effectiveInput = restored.value;

      const requestInput = ToolIoSanitizer.compactToolPayload(effectiveInput);

      hooks.emit({
        ...base,
        type: "tool-requested",
        stepNumber,
        toolName: definition.name,
        toolCallId,
        ...(requestInput === undefined ? {} : { input: requestInput }),
      });

      const aborted = () => signal?.aborted === true || hooks.signal?.aborted === true;

      if (aborted()) {
        throw NoSvgToolExecutorFactory.abortError([signal, hooks.signal]);
      }

      const validation = definition.validate(effectiveInput);

      if (!validation.ok) {
        record({
          toolName: definition.name,
          toolCallId,
          category: "validation-error",
          durationMs: Math.max(0, now() - startedAt),
        }, stepNumber);

        hooks.emit({
          ...base,
          type: "tool-validation-failed",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          reason: validation.reason,
        });

        return { ok: false as const, error: validation.reason };
      }

      hooks.emit({
        ...base,
        type: "tool-execution-started",
        stepNumber,
        toolName: definition.name,
        toolCallId,
      });

      if (aborted() || !hooks.isCurrent()) {
        if (!hooks.isCurrent()) {
          return { ok: false as const, error: "agent context changed; result discarded" };
        }

        throw NoSvgToolExecutorFactory.abortError([signal, hooks.signal]);
      }

      const value = validation.value;

      try {
        const callSignal = AbortSignalUnion.either(signal, hooks.signal);

        const handled = await definition.handle(value, {
          contextKey: hooks.contextKey,
          ...(callSignal === undefined ? {} : { signal: callSignal }),
          isCurrent: hooks.isCurrent,
        });

        const outcome = definition.verbatimResult === true ? handled : EmbeddedRasterVault.elideValue(handled);
        const durationMs = Math.max(0, now() - startedAt);

        if (!outcome.ok) {
          const category: NoSvgToolResultCategory = outcome.conflict === true ? "conflict" : "error";
          record({ toolName: definition.name, toolCallId, category, durationMs }, stepNumber);

          hooks.emit({
            ...base,
            type: "tool-result",
            stepNumber,
            toolName: definition.name,
            toolCallId,
            category,
            durationMs,
            message: ToolIoSanitizer.compactFailureMessage(outcome.error),
          });

          return { ok: false as const, error: outcome.error };
        }

        const category: NoSvgToolResultCategory = definition.kind === "mutation" ? "mutation" : "read";
        const resultSummary = ToolIoSanitizer.compactToolPayload(outcome.summary);
        const resultOutput = ToolIoSanitizer.compactToolPayload(outcome.data);
        const resultPreview = ToolIoSanitizer.imagePreviewFromToolData(definition.name, outcome.data);
        const referencePreview = ToolReferencePreviewReader.fromToolData(definition.name, outcome.data);
        let operationId: string | undefined;

        if (definition.kind === "mutation") {
          const rawOperationId = value["operationId"];
          operationId = typeof rawOperationId === "string" ? rawOperationId : undefined;

          if (operationId !== undefined) {
            hooks.onMutationCommitted?.(operationId);
          }
        }

        if (
          outcome.previousRevision !== undefined
          && outcome.revision !== undefined
          && outcome.revision !== outcome.previousRevision
        ) {
          const revisionSummary = ToolIoSanitizer.compactToolPayload(outcome.summary);
          const revisionAffectedIds = ToolIoSanitizer.affectedIdsFromToolData(outcome.data);

          hooks.onRevisionChanged?.({
            toolName: definition.name,
            operationId: operationId ?? "",
            previousRevision: outcome.previousRevision,
            revision: outcome.revision,
            ...(revisionSummary === undefined ? {} : { summary: revisionSummary }),
            ...(revisionAffectedIds === undefined ? {} : { affectedIds: revisionAffectedIds }),
          });

          hooks.emit({
            ...base,
            type: "document-revision-changed",
            toolName: definition.name,
            operationId: operationId ?? "",
            previousRevision: outcome.previousRevision,
            revision: outcome.revision,
            ...(revisionSummary === undefined ? {} : { summary: revisionSummary }),
            ...(revisionAffectedIds === undefined ? {} : { affectedIds: revisionAffectedIds }),
          });
        }

        record({
          toolName: definition.name,
          toolCallId,
          category,
          ...(operationId === undefined ? {} : { operationId }),
          durationMs,
        }, stepNumber);

        hooks.emit({
          ...base,
          type: "tool-result",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          category,
          durationMs,
          ...(resultSummary === undefined ? {} : { summary: resultSummary }),
          ...(resultOutput === undefined ? {} : { output: resultOutput }),
          ...(resultPreview === undefined ? {} : { preview: resultPreview }),
          ...(referencePreview === undefined ? {} : { referencePreview }),
        });

        return {
          ok: true as const,
          ...(outcome.summary === undefined ? {} : { summary: outcome.summary }),
          ...(outcome.revision === undefined ? {} : { revision: outcome.revision }),
          ...(outcome.data === undefined ? {} : { data: outcome.data }),
        };
      } catch (error) {
        if (NoSvgToolExecutorFactory.isAbortError(error) || aborted() || !hooks.isCurrent()) {
          throw error;
        }

        const durationMs = Math.max(0, now() - startedAt);
        record({ toolName: definition.name, toolCallId, category: "error", durationMs }, stepNumber);
        const failureMessage = error instanceof Error ? error.message : "tool execution failed";

        hooks.emit({
          ...base,
          type: "tool-result",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          category: "error",
          durationMs,
          message: ToolIoSanitizer.compactFailureMessage(failureMessage),
        });

        return {
          ok: false as const,
          error: failureMessage,
        };
      }
    }

    return {
      definitions,
      execute,
      records: () => [...recorded],
    };
  }

  private static isAbortError(value: unknown): boolean
  {
    if (value instanceof DOMException) {
      return value.name === "AbortError";
    }

    return (
      value instanceof Error
      && (value.name === "AbortError"
        || value.message.toLowerCase().includes("aborted")
        || value.message.toLowerCase().includes("abort"))
    );
  }

  private static abortError(signals: readonly (AbortSignal | undefined)[]): Error
  {
    for (const signal of signals) {
      const reason: unknown = signal?.reason;

      if (reason instanceof Error) {
        return reason;
      }
    }

    return new DOMException("Aborted", "AbortError");
  }
}
