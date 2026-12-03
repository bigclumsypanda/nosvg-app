import type { ExportJob } from "../Interfaces/ExportJob";
import { ExportCancellationError } from "./ExportCancellationError";

export class ExportJobTracker
{
  static start(sequence: number, signal: AbortSignal | undefined, requestIsCurrent: (() => boolean) | undefined, sequenceIsCurrent: () => boolean): ExportJob
  {
    return {
      sequence,
      signal,
      isCurrent: () => sequenceIsCurrent() && signal?.aborted !== true && (requestIsCurrent?.() ?? true),
    };
  }

  static assertCurrent(job: ExportJob): void
  {
    if (job.isCurrent()) {
      return;
    }

    throw new ExportCancellationError(job.signal?.aborted === true ? "cancelled" : "stale", "export was cancelled or superseded before it could be written");
  }
}
