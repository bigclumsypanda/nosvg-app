import { DOCUMENT_MUTATION_BUDGETS } from "../Config/DocumentMutationBudgets";
import type { MutationNotApplied } from "../Interfaces/MutationNotApplied";
import type { MutationChangeType } from "../Types/MutationChangeType";

export class MutationResultCompactor
{
  static compact(input: {
    toolName: string;
    operationId: string;
    changeType: MutationChangeType;
    affectedIds: readonly string[];
    warnings: readonly { readonly code: string; readonly message: string }[];
    revision: number;
    deduplicated: boolean;
    notApplied?: readonly MutationNotApplied[];
  }): Record<string, unknown>
  {
    const affectedIds = input.affectedIds.length > DOCUMENT_MUTATION_BUDGETS.maxAffectedIds ? [...input.affectedIds.slice(0, DOCUMENT_MUTATION_BUDGETS.maxAffectedIds)] : [...input.affectedIds];

    const warnings = input.warnings
      .slice(0, DOCUMENT_MUTATION_BUDGETS.maxWarnings)
      .map((warning) => ({
        code: warning.code,
        message: warning.message,
      }));

    const data: Record<string, unknown> = {
      revision: input.revision,
      operationId: input.operationId,
      tool: input.toolName,
      changeType: input.changeType,
      affectedIds,
      affectedCount: input.affectedIds.length,
      warnings,
      ...(input.affectedIds.length > affectedIds.length ? { affectedTruncated: true as const } : {}),
      ...(input.warnings.length > warnings.length ? { warningsTruncated: true as const } : {}),
      ...(input.deduplicated ? { deduplicated: true as const } : {}),
      ...(input.notApplied !== undefined && input.notApplied.length > 0 ? { notApplied: input.notApplied.map((skipped) => ({ index: skipped.index, reason: skipped.reason })) } : {}),
    };

    const size = JSON.stringify(data).length;

    if (size > DOCUMENT_MUTATION_BUDGETS.resultMaxChars) {
      data["warnings"] = (data["warnings"] as readonly unknown[]).slice(0, 3);
      data["warningsTruncated"] = true as const;
    }

    return data;
  }
}
