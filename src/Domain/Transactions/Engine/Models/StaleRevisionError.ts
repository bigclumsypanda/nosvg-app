export class StaleRevisionError extends Error
{
  readonly baseRevision: number;
  readonly currentRevision: number;

  constructor(baseRevision: number, currentRevision: number)
  {
    super(`stale revision: transaction authored against ${baseRevision} but the document is at ${currentRevision}; re-read the current context and retry`);
    this.name = "StaleRevisionError";
    this.baseRevision = baseRevision;
    this.currentRevision = currentRevision;
  }
}
