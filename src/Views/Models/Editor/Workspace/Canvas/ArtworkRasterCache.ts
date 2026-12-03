import { ArtworkImageCache } from "./ArtworkImageCache";
import { ArtworkRasterizer } from "./ArtworkRasterizer";
import { ARTWORK_RASTER_CONFIG } from "./Config/ArtworkRasterConfig";
import type { RasterEntry } from "./Interfaces/RasterEntry";
import type { RasterRequest } from "./Interfaces/RasterRequest";
import { RasterEntryStore } from "./RasterEntryStore";
import { RasterTierLadder } from "./RasterTierLadder";

export class ArtworkRasterCache
{
  private readonly images: ArtworkImageCache;
  private readonly entries = new RasterEntryStore();
  private readonly latestBySlot = new Map<string, RasterEntry>();
  private wanted = new Map<RasterEntry, number>();
  private decoding = new Set<string>();
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private onReady: () => void = () => undefined;

  constructor(images: ArtworkImageCache)
  {
    this.images = images;
  }

  beginPaint(): void
  {
    this.generation += 1;

    for (const entry of this.wanted.keys()) {
      entry.image = null;
    }

    this.wanted = new Map();
    this.decoding = new Set();
    this.entries.sweepOneOffs(this.generation);
  }

  resolve(request: RasterRequest, onReady: () => void): CanvasImageSource | null
  {
    const { markup, slot } = request;
    const validSize = request.width > 0 && request.height > 0;

    if (markup === null || !validSize) {
      return this.previous(slot)?.canvas ?? null;
    }

    const tier = RasterTierLadder.tierFor(Math.max(request.width, request.height) * request.density);

    if (tier === null) {
      return slot === null ? this.images.get(markup, onReady) : this.images.getLatest(slot, markup, onReady);
    }

    const aspect = request.width / request.height;
    const known = this.entries.get(markup, tier);

    if (known?.canvas && RasterEntryStore.fits(known, aspect)) {
      this.use(known);
      this.remember(slot, known);

      return known.canvas;
    }

    const image = this.decode(markup, onReady);

    if (image === null) {
      return (this.entries.nearest(markup, tier, aspect) ?? this.previous(slot))?.canvas ?? null;
    }

    const entry = known ?? this.create({ markup, slot, tier, frame: request, aspect });

    if (!RasterEntryStore.fits(entry, aspect) || entry.failed) {
      return image;
    }

    entry.image = image;
    this.use(entry);
    this.want(entry, request.priority, onReady);

    const standIn = this.entries.nearest(markup, tier, aspect) ?? this.previous(slot);

    if (standIn === null) {
      return null;
    }

    return RasterEntryStore.fits(standIn, aspect) ? standIn.canvas : image;
  }

  dispose(): void
  {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.entries.clear();
    this.latestBySlot.clear();
    this.wanted = new Map();
    this.decoding = new Set();
  }

  private decode(markup: string, onReady: () => void): HTMLImageElement | null
  {
    if (this.images.hasFailed(markup)) {
      return null;
    }

    if (!this.decoding.has(markup)) {
      if (this.decoding.size >= ARTWORK_RASTER_CONFIG.maxDecoding) {
        return null;
      }

      this.decoding.add(markup);
    }

    return this.images.get(markup, onReady);
  }

  private create(
    input: { readonly markup: string; readonly slot: string | null; readonly tier: number; readonly frame: { readonly width: number; readonly height: number }; readonly aspect: number },
  ): RasterEntry
  {
    const size = RasterTierLadder.sizeOf(input.frame, input.tier);

    const entry: RasterEntry = {
      markup: input.markup,
      slot: input.slot,
      tier: input.tier,
      width: size.width,
      height: size.height,
      aspect: input.aspect,
      image: null,
      canvas: null,
      failed: false,
      evicted: false,
      used: this.generation,
    };

    this.entries.add(entry);

    return entry;
  }

  private use(entry: RasterEntry): void
  {
    entry.used = this.generation;
  }

  private remember(slot: string | null, entry: RasterEntry): void
  {
    if (slot === null) {
      return;
    }

    const previous = this.latestBySlot.get(slot);
    this.latestBySlot.set(slot, entry);

    if (previous === undefined || previous.markup === entry.markup) {
      return;
    }

    const stillShown = [...this.latestBySlot.values()].some((shown) => shown.markup === previous.markup);

    if (stillShown) {
      return;
    }

    for (const stale of [...(this.entries.tiersOf(previous.markup)?.values() ?? [])]) {
      this.entries.discard(stale);
    }
  }

  private previous(slot: string | null): RasterEntry | null
  {
    const entry = slot === null ? undefined : this.latestBySlot.get(slot);

    if (entry === undefined || entry.evicted || entry.canvas === null) {
      return null;
    }

    this.use(entry);

    return entry;
  }

  private want(entry: RasterEntry, priority: number, onReady: () => void): void
  {
    this.onReady = onReady;
    this.wanted.set(entry, priority);

    if (this.timer === null) {
      this.timer = setTimeout(() => this.work(), 0);
    }
  }

  private work(): void
  {
    this.timer = null;
    const started = performance.now();
    const queue = [...this.wanted.entries()].sort((a, b) => a[1] - b[1]);

    for (const [entry] of queue) {
      this.wanted.delete(entry);
      this.produce(entry);

      if (performance.now() - started >= ARTWORK_RASTER_CONFIG.sliceMs) {
        break;
      }
    }

    this.entries.trim(this.generation);
    this.onReady();
  }

  private produce(entry: RasterEntry): void
  {
    const { image } = entry;

    if (entry.evicted || entry.canvas !== null || entry.failed || image === null) {
      return;
    }

    const canvas = image.naturalWidth > 0 ? ArtworkRasterizer.draw(image, entry) : null;

    if (canvas === null) {
      entry.failed = true;

      return;
    }

    this.entries.produced(entry, canvas);
    this.images.release(entry.markup);
  }
}
