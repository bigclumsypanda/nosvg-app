import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { MutationSanitizePreview } from "./MutationSanitizePreview";
import type { StoredMutationResult } from "./StoredMutationResult";

export interface DocumentMutationToolDependencies
{
  readonly engine: TransactionEngine;
  readonly sortingLayers?: () => readonly SortingLayer[];
  readonly sanitizePreview?: (xml: string, fragment: boolean) => MutationSanitizePreview;
  readonly now?: () => number;
  readonly textMeasurer?: TextMeasurer;
  readonly idempotencyStore?: Map<string, StoredMutationResult>;
  readonly onDiagnostics?: (diagnostic: {
    readonly toolName: string;
    readonly durationMs: number;
    readonly revision: number;
  }) => void;
  readonly onMutationRecorded?: (record: {
    readonly toolName: string;
    readonly operationId: string;
    readonly revision: number;
    readonly deduplicated: boolean;
  }) => void;
}
