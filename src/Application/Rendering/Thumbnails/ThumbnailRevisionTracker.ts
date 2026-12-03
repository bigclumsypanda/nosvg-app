export class ThumbnailRevisionTracker
{
  private readonly sequenceByKey = new Map<string, number>();
  private readonly revisionByKey = new Map<string, number>();
  private readonly keysByDocument = new Map<string, Set<string>>();
  private readonly latestRevisionByDocument = new Map<string, number>();

  track(documentId: string, cacheKey: string, visualRevision: number): void
  {
    this.revisionByKey.set(cacheKey, visualRevision);
    let keys = this.keysByDocument.get(documentId);

    if (keys === undefined) {
      keys = new Set();
      this.keysByDocument.set(documentId, keys);
    }

    keys.add(cacheKey);
  }

  sequence(cacheKey: string): number | undefined
  {
    return this.sequenceByKey.get(cacheKey);
  }

  nextSequence(cacheKey: string): number
  {
    const next = (this.sequenceByKey.get(cacheKey) ?? 0) + 1;
    this.sequenceByKey.set(cacheKey, next);

    return next;
  }

  latestRevision(documentId: string): number | undefined
  {
    return this.latestRevisionByDocument.get(documentId);
  }

  setLatestRevision(documentId: string, visualRevision: number): void
  {
    this.latestRevisionByDocument.set(documentId, visualRevision);
  }

  supersede(documentId: string, keepKeys: ReadonlySet<string> = new Set()): string[]
  {
    const keys = this.keysByDocument.get(documentId);

    if (keys === undefined) {
      return [];
    }

    const detached: string[] = [];

    for (const key of keys) {
      if (keepKeys.has(key)) {
        continue;
      }

      this.nextSequence(key);
      detached.push(key);
    }

    return detached;
  }

  detachOlderRevisions(documentId: string, currentRevision: number): string[]
  {
    const keys = this.keysByDocument.get(documentId);

    if (keys === undefined) {
      return [];
    }

    const detached: string[] = [];

    for (const key of keys) {
      if ((this.revisionByKey.get(key) ?? currentRevision) !== currentRevision) {
        this.nextSequence(key);
        detached.push(key);
      }
    }

    return detached;
  }

  removeDocument(documentId: string): string[]
  {
    const keys = this.keysByDocument.get(documentId);

    if (keys === undefined) {
      return [];
    }

    const removed = [...keys];

    for (const key of removed) {
      this.untrack(documentId, key);
    }

    this.keysByDocument.delete(documentId);
    this.latestRevisionByDocument.delete(documentId);

    return removed;
  }

  evictOlderRevisions(documentId: string, currentRevision: number): string[]
  {
    const keys = this.keysByDocument.get(documentId);

    if (keys === undefined) {
      return [];
    }

    const evicted: string[] = [];

    for (const key of [...keys]) {
      if ((this.revisionByKey.get(key) ?? currentRevision) !== currentRevision) {
        this.untrack(documentId, key);
        evicted.push(key);
      }
    }

    return evicted;
  }

  clear(): void
  {
    this.sequenceByKey.clear();
    this.revisionByKey.clear();
    this.keysByDocument.clear();
    this.latestRevisionByDocument.clear();
  }

  private untrack(documentId: string, cacheKey: string): void
  {
    this.revisionByKey.delete(cacheKey);
    this.sequenceByKey.delete(cacheKey);
    const keys = this.keysByDocument.get(documentId);

    if (keys !== undefined) {
      keys.delete(cacheKey);

      if (keys.size === 0) {
        this.keysByDocument.delete(documentId);
      }
    }
  }
}
