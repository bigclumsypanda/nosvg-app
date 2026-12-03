export class DocumentReadFailures
{
  static missingLayer(layerId: string, revision: number): { ok: false; error: string }
  {
    return {
      ok: false as const,
      error: `layer '${layerId}' was not found at revision ${revision}; `
        + `the document changed — re-read get_layer_tree or find_layers and retry `
        + `with a current id instead of guessing`,
    };
  }

  static staleRevision(expected: number, current: number): { ok: false; error: string; conflict: true }
  {
    return {
      ok: false as const,
      error: `stale revision: request expected revision ${expected} but the document is at `
        + `${current}; re-read the current context and retry`,
      conflict: true as const,
    };
  }

  static budget(message: string): { ok: false; error: string }
  {
    return { ok: false as const, error: message };
  }
}
