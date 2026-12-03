import { MAX_RENDER_MANY_CONCURRENCY } from "../Config/ThumbnailDefaults";
import type { ThumbnailRequest } from "../Interfaces/ThumbnailRequest";
import type { ThumbnailOutcome } from "../Types/ThumbnailOutcome";

export class ThumbnailBatchRenderer
{
  static async render(requests: readonly ThumbnailRequest[], render: (request: ThumbnailRequest) => Promise<ThumbnailOutcome>): Promise<ThumbnailOutcome[]>
  {
    const outcomes = new Array<ThumbnailOutcome>(requests.length);
    let nextIndex = 0;
    const workers = Math.min(MAX_RENDER_MANY_CONCURRENCY, requests.length);

    async function worker(): Promise<void>
    {
      while (nextIndex < requests.length) {
        const index = nextIndex;
        nextIndex += 1;
        outcomes[index] = await render(requests[index]!);
      }
    }

    await Promise.all(Array.from({ length: workers }, () => worker()));

    return outcomes;
  }
}
