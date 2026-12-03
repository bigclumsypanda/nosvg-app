import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";

import { ThumbnailByteCache } from "../Cache/ThumbnailByteCache";
import { ThumbnailCacheKey } from "../Cache/ThumbnailCacheKey";
import { DEFAULT_BACKGROUND, DEFAULT_MAX_CACHE_BYTES } from "../Config/ThumbnailDefaults";
import type { ThumbnailRequest } from "../Interfaces/ThumbnailRequest";
import type { ThumbnailService } from "../Interfaces/ThumbnailService";
import type { ThumbnailServiceDependencies } from "../Interfaces/ThumbnailServiceDependencies";
import type { ThumbnailOutcome } from "../Types/ThumbnailOutcome";
import { ThumbnailBatchRenderer } from "./ThumbnailBatchRenderer";
import { ThumbnailCancellation } from "./ThumbnailCancellation";
import { ThumbnailMetadataPersister } from "./ThumbnailMetadataPersister";
import { ThumbnailRevisionTracker } from "./ThumbnailRevisionTracker";
import { ThumbnailWarnings } from "./ThumbnailWarnings";

export class ThumbnailServiceFactory
{
  static create(dependencies: ThumbnailServiceDependencies): ThumbnailService
  {
    const cache = new ThumbnailByteCache(dependencies.maxCacheBytes ?? DEFAULT_MAX_CACHE_BYTES);
    const revisions = new ThumbnailRevisionTracker();
    const persister = new ThumbnailMetadataPersister(dependencies.thumbnails);
    const inFlight = new Map<string, Promise<ThumbnailOutcome>>();
    let disposed = false;

    function isCurrent(cacheKey: string, sequence: number): boolean
    {
      return !disposed && revisions.sequence(cacheKey) === sequence;
    }

    function detach(keys: readonly string[]): void
    {
      for (const key of keys) {
        inFlight.delete(key);
      }
    }

    function evictOlderRevisions(documentId: string, currentRevision: number): void
    {
      for (const key of revisions.evictOlderRevisions(documentId, currentRevision)) {
        cache.delete(key);
        inFlight.delete(key);
      }
    }

    function removeDocument(documentId: string): void
    {
      for (const key of revisions.removeDocument(documentId)) {
        cache.delete(key);
      }
    }

    async function perform(request: ThumbnailRequest, cacheKey: string, sequence: number): Promise<ThumbnailOutcome>
    {
      if (ThumbnailCancellation.isAborted(request.signal)) {
        return {
          status: "stale",
          cacheKey,
          warnings: [ThumbnailWarnings.create("cancelled", "thumbnail request was cancelled before rendering")],
        };
      }

      if (request.sanitized !== true) {
        return {
          status: "placeholder",
          cacheKey,
          warnings: [
            ThumbnailWarnings.create("render_failed", "input_not_sanitized: thumbnail input is not sanitized"),
          ],
        };
      }

      try {
        const result = await dependencies.renderer.renderPng({
          svg: request.svg,
          sanitized: true,
          revision: request.visualRevision,
          width: request.settings.width,
          height: request.settings.height,
          scale: request.settings.scale,
          bounds: request.settings.bounds,
          background: request.settings.background ?? DEFAULT_BACKGROUND,
          fonts: request.settings.fonts,
          purpose: "thumbnail",
        });

        if (!isCurrent(cacheKey, sequence) || ThumbnailCancellation.isAborted(request.signal)) {
          return {
            status: "stale",
            cacheKey,
            warnings: [
              ThumbnailWarnings.create("cancelled", "thumbnail result was superseded before it could be cached"),
            ],
          };
        }

        const resultWarnings = ThumbnailWarnings.fromRenderResult(result);
        cache.set(cacheKey, result);
        const persistWarnings = await persister.upsert(request, cacheKey, result);

        if (!isCurrent(cacheKey, sequence)) {
          cache.delete(cacheKey);

          return {
            status: "stale",
            cacheKey,
            warnings: [ThumbnailWarnings.create("cancelled", "thumbnail result was superseded while caching")],
          };
        }

        evictOlderRevisions(request.documentId, request.visualRevision);

        return {
          status: "ready",
          cacheKey,
          bytes: new Uint8Array(result.bytes),
          width: result.width,
          height: result.height,
          warnings: [...resultWarnings, ...persistWarnings],
        };
      } catch (error) {
        if (!isCurrent(cacheKey, sequence) || ThumbnailCancellation.isAborted(request.signal)) {
          return {
            status: "stale",
            cacheKey,
            warnings: ThumbnailWarnings.fromError(error),
          };
        }

        return {
          status: "placeholder",
          cacheKey,
          warnings: ThumbnailWarnings.fromError(error),
        };
      }
    }

    async function render(request: ThumbnailRequest): Promise<ThumbnailOutcome>
    {
      const engineKey = dependencies.renderer.engineCompatibilityKey ?? RENDER_ENGINE_COMPATIBILITY_KEY;
      const cacheKey = ThumbnailCacheKey.build(request, engineKey);

      if (disposed) {
        return {
          status: "stale",
          cacheKey,
          warnings: [ThumbnailWarnings.create("cancelled", "thumbnail service has been disposed")],
        };
      }

      const cached = cache.get(cacheKey);

      if (cached !== undefined && !ThumbnailCancellation.isAborted(request.signal)) {
        return {
          status: "ready",
          cacheKey,
          bytes: new Uint8Array(cached.bytes),
          width: cached.width,
          height: cached.height,
          warnings: [],
        };
      }

      const existing = inFlight.get(cacheKey);

      if (existing !== undefined) {
        return existing;
      }

      const latest = revisions.latestRevision(request.documentId);

      if (latest !== undefined && request.visualRevision < latest) {
        return {
          status: "stale",
          cacheKey,
          warnings: [
            ThumbnailWarnings.create("cancelled", `thumbnail revision ${request.visualRevision} was superseded by revision ${latest}`),
          ],
        };
      }

      const isNewRevision = latest === undefined || request.visualRevision > latest;

      if (isNewRevision) {
        revisions.setLatestRevision(request.documentId, request.visualRevision);
        detach(revisions.detachOlderRevisions(request.documentId, request.visualRevision));
      }

      revisions.track(request.documentId, cacheKey, request.visualRevision);
      const sequence = revisions.nextSequence(cacheKey);
      const pending = perform(request, cacheKey, sequence);
      inFlight.set(cacheKey, pending);

      try {
        return await pending;
      } finally {
        if (inFlight.get(cacheKey) === pending) {
          inFlight.delete(cacheKey);
        }
      }
    }

    return {
      render,
      async renderMany(requests)
      {
        if (requests.length === 0) {
          return [];
        }

        return ThumbnailBatchRenderer.render(requests, render);
      },
      async invalidate(documentId, reason = "visual")
      {
        if (reason === "metadata") {
          return;
        }

        detach(revisions.supersede(documentId));
        removeDocument(documentId);

        try {
          await dependencies.thumbnails?.invalidate(documentId);
        } catch {
        }
      },
      cancel(documentId)
      {
        detach(revisions.supersede(documentId));
      },
      dispose()
      {
        disposed = true;
        cache.clear();
        inFlight.clear();
        revisions.clear();
      },
    };
  }
}
