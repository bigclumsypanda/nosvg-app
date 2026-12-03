import type { TraceOrderConflict } from "../Interfaces/TraceOrderConflict";

export class TraceImportPlanError extends Error
{
  override readonly name = "TraceImportPlanError";

  readonly conflict: TraceOrderConflict | null;

  constructor(message: string, conflict: TraceOrderConflict | null = null)
  {
    super(message);
    this.conflict = conflict;
  }
}
