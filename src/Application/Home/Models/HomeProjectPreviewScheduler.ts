import { HOME_PROJECT_PREVIEW_CONCURRENCY } from "../Config/HomeProjectPreviewConfig";
import type { HomeProjectPreview } from "../Interfaces/HomeProjectPreview";

export class HomeProjectPreviewScheduler
{
  private readonly pending: Array<{
    readonly run: () => Promise<HomeProjectPreview | null>;
    readonly resolve: (preview: HomeProjectPreview | null) => void;
    readonly reject: (error: unknown) => void;
    readonly signal?: AbortSignal;
  }> = [];

  private active = 0;
  private disposed = false;

  schedule(run: () => Promise<HomeProjectPreview | null>, signal?: AbortSignal): Promise<HomeProjectPreview | null>
  {
    if (this.disposed || signal?.aborted === true) {
      return Promise.resolve(null);
    }

    return new Promise((resolve, reject) => {
      this.pending.push({ run, resolve, reject, ...(signal === undefined ? {} : { signal }) });
      this.drain();
    });
  }

  dispose(): void
  {
    this.disposed = true;

    for (const job of this.pending.splice(0)) {
      job.resolve(null);
    }
  }

  private drain(): void
  {
    while (!this.disposed && this.active < HOME_PROJECT_PREVIEW_CONCURRENCY) {
      const job = this.pending.shift();

      if (job === undefined) {
        return;
      }

      if (job.signal?.aborted === true) {
        job.resolve(null);
        continue;
      }

      this.active += 1;

      void job.run().then(job.resolve, job.reject).finally(() => {
        this.active -= 1;
        this.drain();
      });
    }
  }
}
