import { ARTWORK_RASTER_CONFIG } from "./Config/ArtworkRasterConfig";
import type { RasterEntry } from "./Interfaces/RasterEntry";

export class RasterEntryStore
{
  private readonly byMarkup = new Map<string, Map<number, RasterEntry>>();
  private bytes = 0;

  get(markup: string, tier: number): RasterEntry | undefined
  {
    return this.byMarkup.get(markup)?.get(tier);
  }

  tiersOf(markup: string): ReadonlyMap<number, RasterEntry> | undefined
  {
    return this.byMarkup.get(markup);
  }

  static fits(entry: RasterEntry, aspect: number): boolean
  {
    return Math.abs(entry.aspect - aspect) <= entry.aspect * ARTWORK_RASTER_CONFIG.aspectTolerance;
  }

  nearest(markup: string, wantedTier: number, aspect: number): RasterEntry | null
  {
    const tiers = this.byMarkup.get(markup);
    let smaller: RasterEntry | null = null;

    for (const tier of ARTWORK_RASTER_CONFIG.tiers) {
      const candidate = tiers?.get(tier);
      const usable = candidate !== undefined && candidate.canvas !== null && RasterEntryStore.fits(candidate, aspect);

      if (!usable) {
        continue;
      }

      if (tier >= wantedTier) {
        return candidate;
      }

      smaller = candidate;
    }

    return smaller;
  }

  add(entry: RasterEntry): void
  {
    const tiers = this.byMarkup.get(entry.markup) ?? new Map<number, RasterEntry>();

    tiers.set(entry.tier, entry);
    this.byMarkup.set(entry.markup, tiers);
  }

  all(): RasterEntry[]
  {
    const entries = [...this.byMarkup.values()].flatMap((tiers) => [...tiers.values()]);

    return entries.sort((a, b) => a.used - b.used);
  }

  produced(entry: RasterEntry, canvas: HTMLCanvasElement): void
  {
    entry.image = null;
    entry.canvas = canvas;
    this.bytes += RasterEntryStore.bytesOf(entry);
  }

  discard(entry: RasterEntry): void
  {
    const tiers = this.byMarkup.get(entry.markup);

    if (tiers?.get(entry.tier) === entry) {
      tiers.delete(entry.tier);
    }

    if (tiers?.size === 0) {
      this.byMarkup.delete(entry.markup);
    }

    if (entry.canvas !== null) {
      this.bytes -= RasterEntryStore.bytesOf(entry);
    }

    RasterEntryStore.release(entry);
  }

  trim(generation: number): void
  {
    for (const entry of this.all()) {
      if (this.bytes <= ARTWORK_RASTER_CONFIG.budgetBytes) {
        return;
      }

      if (entry.used !== generation) {
        this.discard(entry);
      }
    }
  }

  sweepOneOffs(generation: number): void
  {
    for (const entry of this.all()) {
      if (entry.slot === null && entry.used < generation - 1) {
        this.discard(entry);
      }
    }
  }

  clear(): void
  {
    for (const entry of this.all()) {
      RasterEntryStore.release(entry);
    }

    this.byMarkup.clear();
    this.bytes = 0;
  }

  private static bytesOf(entry: RasterEntry): number
  {
    return entry.width * entry.height * ARTWORK_RASTER_CONFIG.bytesPerPixel;
  }

  private static release(entry: RasterEntry): void
  {
    entry.evicted = true;
    entry.image = null;

    if (entry.canvas === null) {
      return;
    }

    entry.canvas.width = 0;
    entry.canvas.height = 0;
    entry.canvas = null;
  }
}
