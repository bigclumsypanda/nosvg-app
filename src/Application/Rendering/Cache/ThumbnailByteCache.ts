import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";

import type { CachedThumbnail } from "../Interfaces/CachedThumbnail";

export class ThumbnailByteCache
{
  private readonly bytesByKey = new Map<string, CachedThumbnail>();
  private readonly maxBytes: number;
  private cachedBytes = 0;

  constructor(maxBytes: number)
  {
    this.maxBytes = maxBytes;
  }

  get(cacheKey: string): CachedThumbnail | undefined
  {
    const cached = this.bytesByKey.get(cacheKey);

    if (cached === undefined) {
      return undefined;
    }

    this.bytesByKey.delete(cacheKey);
    this.bytesByKey.set(cacheKey, cached);

    return cached;
  }

  set(cacheKey: string, result: RenderPngResult): void
  {
    this.delete(cacheKey);

    if (result.bytes.byteLength > this.maxBytes) {
      return;
    }

    const cached: CachedThumbnail = {
      bytes: new Uint8Array(result.bytes),
      width: result.width,
      height: result.height,
    };

    this.bytesByKey.set(cacheKey, cached);
    this.cachedBytes += cached.bytes.byteLength;

    while (this.cachedBytes > this.maxBytes) {
      const oldestKey = this.bytesByKey.keys().next().value;

      if (oldestKey === undefined) {
        break;
      }

      this.delete(oldestKey);
    }
  }

  delete(cacheKey: string): void
  {
    const cached = this.bytesByKey.get(cacheKey);

    if (cached === undefined) {
      return;
    }

    this.bytesByKey.delete(cacheKey);
    this.cachedBytes -= cached.bytes.byteLength;
  }

  clear(): void
  {
    this.bytesByKey.clear();
    this.cachedBytes = 0;
  }
}
