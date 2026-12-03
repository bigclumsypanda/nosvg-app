import { CanvasFontEmbedding } from "@/Views/Lib/Fonts/CanvasFontEmbedding";

import type { CacheEntry } from "./Interfaces/CacheEntry";

export class ArtworkImageCache
{
  private readonly entries = new Map<string, CacheEntry>();
  private readonly broken = new Set<string>();
  private readonly latestBySlot = new Map<string, HTMLImageElement>();
  private readonly maxEntries: number;

  constructor(maxEntries = 48)
  {
    this.maxEntries = Math.max(1, maxEntries);
  }

  hasFailed(markup: string): boolean
  {
    return this.broken.has(markup);
  }

  release(markup: string): void
  {
    const entry = this.entries.get(markup);

    if (entry === undefined) {
      return;
    }

    URL.revokeObjectURL(entry.url);
    this.entries.delete(markup);

    for (const [slot, image] of this.latestBySlot) {
      if (image === entry.image) {
        this.latestBySlot.delete(slot);
      }
    }
  }

  get(markup: string, onReady: () => void): HTMLImageElement | null
  {
    const cached = this.entries.get(markup);

    if (cached !== undefined) {
      this.entries.delete(markup);
      this.entries.set(markup, cached);

      return cached.image.complete && cached.image.naturalWidth > 0 ? cached.image : null;
    }

    if (this.broken.has(markup)) {
      return null;
    }

    const url = URL.createObjectURL(new Blob([CanvasFontEmbedding.apply(markup)], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    this.entries.delete(markup);
    this.entries.set(markup, { image, url });
    this.evict();

    image.onload = (): void => {
      onReady();
    };

    image.onerror = (): void => {
      this.entries.delete(markup);
      URL.revokeObjectURL(url);
      this.broken.add(markup);
    };

    image.src = url;

    return null;
  }

  getLatest(slot: string, markup: string, onReady: () => void): HTMLImageElement | null
  {
    const image = this.get(markup, onReady);

    if (image === null) {
      return this.latestBySlot.get(slot) ?? null;
    }

    this.latestBySlot.set(slot, image);

    return image;
  }

  invalidate(): void
  {
    for (const entry of this.entries.values()) {
      URL.revokeObjectURL(entry.url);
    }

    this.entries.clear();
    this.broken.clear();
  }

  clear(): void
  {
    for (const entry of this.entries.values()) {
      URL.revokeObjectURL(entry.url);
    }

    this.entries.clear();
    this.broken.clear();
    this.latestBySlot.clear();
  }

  private evict(): void
  {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();

      if (oldest.done === true) {
        return;
      }

      const entry = this.entries.get(oldest.value);

      if (entry !== undefined) {
        URL.revokeObjectURL(entry.url);
      }

      this.entries.delete(oldest.value);
    }
  }
}
