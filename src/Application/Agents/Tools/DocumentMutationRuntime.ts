import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";
import { TextBoxOperationLayout } from "@/Domain/Text/Models/TextBoxOperationLayout";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { DocumentMutationToolDependencies } from "../Interfaces/DocumentMutationToolDependencies";
import type { MutationNotApplied } from "../Interfaces/MutationNotApplied";
import type { MutationRuntime } from "../Interfaces/MutationRuntime";
import type { MutationSanitizePreview } from "../Interfaces/MutationSanitizePreview";
import type { StoredMutationResult } from "../Interfaces/StoredMutationResult";
import { MutationDomainFailureMapper } from "../Models/MutationDomainFailureMapper";
import { MutationIdempotencyStore } from "../Models/MutationIdempotencyStore";
import { MutationResultCompactor } from "../Models/MutationResultCompactor";
import { MutationTargetGuard } from "../Models/MutationTargetGuard";
import { ParameterDeclarationExpander } from "../Parameters/Models/ParameterDeclarationExpander";
import { ParameterIdOwners } from "../Parameters/Models/ParameterIdOwners";
import type { MutationChangeType } from "../Types/MutationChangeType";
import type { MutationFailResult } from "../Types/MutationFailResult";
import type { MutationOkResult } from "../Types/MutationOkResult";

export class DocumentMutationRuntime
{
  static create(dependencies: DocumentMutationToolDependencies): MutationRuntime
  {
    const engine = dependencies.engine;
    const now = dependencies.now ?? Date.now;
    const store = new MutationIdempotencyStore(dependencies.idempotencyStore);
    const guard = new MutationTargetGuard(engine);

    function report(toolName: string, startedAt: number, revision: number): void
    {
      dependencies.onDiagnostics?.({
        toolName,
        durationMs: Math.max(0, now() - startedAt),
        revision,
      });
    }

    function previewWarnings(xml: string, fragment: boolean): MutationSanitizePreview["warnings"]
    {
      if (dependencies.sanitizePreview === undefined) {
        return [];
      }

      try {
        return dependencies.sanitizePreview(xml, fragment).warnings;
      } catch {
        // Diagnostics only: the engine re-sanitizes before commit, so a missing preview never weakens safety.
        return [];
      }
    }

    function finish(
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
      notApplied: readonly MutationNotApplied[] = [],
    ): MutationOkResult
    {
      const data = MutationResultCompactor.compact({
        notApplied,
        toolName,
        operationId,
        changeType,
        affectedIds: commit.affectedIds,
        warnings,
        revision: commit.revision,
        deduplicated: commit.deduplicated,
      });

      if (!commit.deduplicated) {
        store.remember(toolName, operationId, fingerprintPayload, {
          summary: commit.summary,
          previousRevision,
          revision: commit.revision,
          data,
        });
      }

      dependencies.onMutationRecorded?.({
        toolName,
        operationId,
        revision: commit.revision,
        deduplicated: commit.deduplicated,
      });

      report(toolName, startedAt, commit.revision);
      const warningNote = warnings.length > 0 ? ` (${warnings.length} warning${warnings.length === 1 ? "" : "s"})` : "";
      const skippedNote = notApplied.length > 0 ? `; ${notApplied.length} not applied, see notApplied` : "";

      return {
        ok: true as const,
        summary: `${commit.summary} (revision ${commit.revision})${warningNote}${skippedNote}`,
        previousRevision,
        revision: commit.revision,
        data,
      };
    }

    function replayStored(toolName: string, startedAt: number, operationId: string, stored: StoredMutationResult): MutationOkResult
    {
      dependencies.onMutationRecorded?.({
        toolName,
        operationId,
        revision: stored.revision,
        deduplicated: true,
      });

      report(toolName, startedAt, engine.revision);

      return {
        ok: true as const,
        summary: stored.summary,
        previousRevision: stored.previousRevision,
        revision: stored.revision,
        data: { ...stored.data, deduplicated: true as const },
      };
    }

    function submit(baseRevision: number, operations: readonly DocumentOperation[], operationId: string): { revision: number; summary: string; affectedIds: readonly string[]; deduplicated: boolean }
    {
      const measurer = dependencies.textMeasurer;

      const result = engine.submit({
        source: "ai",
        baseRevision,
        operations: measurer === undefined ? operations : TextBoxOperationLayout.apply(operations, engine.treeState(), measurer),
        idempotencyId: operationId,
        label: `ai:${operationId}`,
      });

      return {
        revision: result.revision,
        summary: result.summary,
        affectedIds: result.affectedIds,
        deduplicated: result.deduplicated,
      };
    }

    function domainFailure(toolName: string, startedAt: number, error: unknown): MutationFailResult
    {
      report(toolName, startedAt, engine.revision);

      return MutationDomainFailureMapper.map(error);
    }

    return {
      engine,
      sortingLayers: () => SortingLayerCatalog.normalize(dependencies.sortingLayers?.()),
      now,
      report,
      previewWarnings,
      checkReplay: (toolName, operationId, fingerprintPayload) => store.checkReplay(toolName, operationId, fingerprintPayload),
      finish,
      replayStored,
      submit,
      domainFailure,
      requireTarget: (layerId, operation) => guard.requireTarget(layerId, operation),
      assertUnlockedTarget: (layerId) => guard.assertUnlockedTarget(layerId),
      assertSubtreeUnlocked: (layerId) => guard.assertSubtreeUnlocked(layerId),
      expandParameters: (request) =>
        ParameterDeclarationExpander.expand({
          ...request,
          takenIds: ParameterIdOwners.collect(engine.treeState().manifest, request.layerId),
        }),
    };
  }
}
