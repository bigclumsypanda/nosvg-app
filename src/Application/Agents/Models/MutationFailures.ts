export class MutationFailures
{
  static mutationError(message: string, conflict = false): { ok: false; error: string; conflict?: true }
  {
    return conflict ? { ok: false as const, error: message, conflict: true as const } : { ok: false as const, error: message };
  }

  static staleRevisionMessage(baseRevision: number, currentRevision: number): string
  {
    return (
      `revision_conflict: mutation was authored against revision ${baseRevision} but the `
      + `document is at revision ${currentRevision}; nothing was changed — re-read the `
      + `affected state (get_document_summary, get_layer_tree or get_layer) and retry `
      + `with baseRevision ${currentRevision} and a new operationId`
    );
  }
}
