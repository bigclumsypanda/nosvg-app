import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { ParameterExpansion } from "../Parameters/Interfaces/ParameterExpansion";
import type { ParameterExpansionRequest } from "../Parameters/Interfaces/ParameterExpansionRequest";
import type { MutationChangeType } from "../Types/MutationChangeType";
import type { MutationFailResult } from "../Types/MutationFailResult";
import type { MutationOkResult } from "../Types/MutationOkResult";
import type { ReplayCheck } from "../Types/ReplayCheck";
import type { DocumentMutationToolDependencies } from "./DocumentMutationToolDependencies";
import type { MutationNotApplied } from "./MutationNotApplied";
import type { MutationSanitizePreview } from "./MutationSanitizePreview";
import type { StoredMutationResult } from "./StoredMutationResult";

export interface MutationRuntime
{
  readonly engine: DocumentMutationToolDependencies["engine"];
  readonly sortingLayers: () => readonly SortingLayer[];
  readonly now: () => number;
  readonly report: (toolName: string, startedAt: number, revision: number) => void;
  readonly previewWarnings: (xml: string, fragment: boolean) => MutationSanitizePreview["warnings"];
  readonly checkReplay: (toolName: string, operationId: string, fingerprintPayload: Record<string, unknown>) => ReplayCheck;
  readonly finish: (
    toolName: string,
    startedAt: number,
    operationId: string,
    changeType: MutationChangeType,
    commit: {
      revision: number;
      summary: string;
      affectedIds: readonly string[];
      deduplicated: boolean;
    },
    previousRevision: number,
    warnings: readonly { readonly code: string; readonly message: string }[],
    fingerprintPayload: Record<string, unknown>,
    notApplied?: readonly MutationNotApplied[],
  ) => MutationOkResult;
  readonly replayStored: (toolName: string, startedAt: number, operationId: string, stored: StoredMutationResult) => MutationOkResult;
  readonly submit: (
    baseRevision: number,
    operations: readonly DocumentOperation[],
    operationId: string,
  ) => { revision: number; summary: string; affectedIds: readonly string[]; deduplicated: boolean };
  readonly domainFailure: (toolName: string, startedAt: number, error: unknown) => MutationFailResult;
  readonly requireTarget: (layerId: string, operation: string) => void;
  readonly assertUnlockedTarget: (layerId: string) => void;
  readonly assertSubtreeUnlocked: (layerId: string) => void;
  readonly expandParameters: (request: Omit<ParameterExpansionRequest, "takenIds">) => ParameterExpansion;
}
