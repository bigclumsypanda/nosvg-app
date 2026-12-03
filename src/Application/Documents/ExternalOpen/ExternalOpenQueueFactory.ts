import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";

import type { ExternalOpenQueue } from "../Interfaces/ExternalOpenQueue";
import { ExternalOpenPathParser } from "./ExternalOpenPathParser";

export class ExternalOpenQueueFactory
{
  static create(processPath: (path: string) => Promise<boolean>): ExternalOpenQueue
  {
    const pendingPaths: string[] = [];
    const scheduledPaths = new Set<string>();
    let processing = false;
    let disposed = false;

    async function drain(): Promise<void>
    {
      if (processing || disposed) {
        return;
      }

      processing = true;

      try {
        while (!disposed && pendingPaths.length > 0) {
          const path = pendingPaths.shift();

          if (path === undefined) {
            continue;
          }

          const key = ExternalOpenPathParser.normalizePath(path);

          let continueQueue = true;

          try {
            continueQueue = await processPath(path);
          } catch {
          } finally {
            scheduledPaths.delete(key);
          }

          if (!continueQueue) {
            pendingPaths.length = 0;
            scheduledPaths.clear();
          }
        }
      } finally {
        processing = false;
      }
    }

    return {
      enqueue(event: ExternalOpenEvent)
      {
        if (disposed) {
          return;
        }

        for (const path of ExternalOpenPathParser.parse(event)) {
          const key = ExternalOpenPathParser.normalizePath(path);

          if (scheduledPaths.has(key)) {
            continue;
          }

          scheduledPaths.add(key);
          pendingPaths.push(path);
        }

        void drain();
      },
      dispose()
      {
        disposed = true;
        pendingPaths.length = 0;
        scheduledPaths.clear();
      },
    };
  }
}
