import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ArtworkImageCache } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkImageCache";
import { ArtworkRasterCache } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkRasterCache";
import type { RasterRequest } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/RasterRequest";

vi.mock("@/Views/Models/Editor/Workspace/Canvas/Config/ArtworkRasterConfig", async (original) => {
  const actual = await original<typeof import("@/Views/Models/Editor/Workspace/Canvas/Config/ArtworkRasterConfig")>();

  return { ARTWORK_RASTER_CONFIG: { ...actual.ARTWORK_RASTER_CONFIG, budgetBytes: 140_000, maxDecoding: 2 } };
});

type FakeCanvas = { width: number; height: number; getContext: () => { drawImage: () => void; getImageData: () => void } };

class FakeImage
{
  complete = true;
  naturalWidth = 10;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  set src(_url: string)
  {
    this.complete = true;
  }
}

function request(input: Partial<RasterRequest> & Pick<RasterRequest, "markup">): RasterRequest
{
  return { slot: "frame", width: 100, height: 100, density: 1, priority: 0, ...input };
}

describe("ArtworkRasterCache", () => {
  const canvases: FakeCanvas[] = [];
  let images: ArtworkImageCache;
  let cache: ArtworkRasterCache;

  function paint(requests: readonly RasterRequest[]): (CanvasImageSource | null)[]
  {
    cache.beginPaint();
    const drawn = requests.map((each) => cache.resolve(each, () => undefined));
    vi.runOnlyPendingTimers();

    return drawn;
  }

  function settle(requests: readonly RasterRequest[]): (CanvasImageSource | null)[]
  {
    paint(requests);
    paint(requests);

    return paint(requests);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    canvases.length = 0;
    vi.stubGlobal("Image", FakeImage);
    vi.stubGlobal("URL", { createObjectURL: (): string => "blob:x", revokeObjectURL: (): void => undefined });

    vi.stubGlobal("document", {
      createElement: (): FakeCanvas => {
        const canvas: FakeCanvas = { width: 0, height: 0, getContext: () => ({ drawImage: () => undefined, getImageData: () => undefined }) };
        canvases.push(canvas);

        return canvas;
      },
    });

    images = new ArtworkImageCache();
    cache = new ArtworkRasterCache(images);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows nothing until the first raster exists, then that raster", () => {
    expect(paint([request({ markup: "<svg id='a'/>" })])).toEqual([null]);

    const [drawn] = settle([request({ markup: "<svg id='a'/>" })]);

    expect(drawn).toBe(canvases[0]);
    expect(canvases[0]).toMatchObject({ width: 128, height: 128 });
  });

  it("hands the decoded vector image back once its raster exists, and never asks for it again", () => {
    const release = vi.spyOn(images, "release");
    const get = vi.spyOn(images, "get");

    settle([request({ markup: "<svg id='a'/>" })]);
    get.mockClear();

    expect(paint([request({ markup: "<svg id='a'/>" })])).toEqual([canvases[0]]);
    expect(release).toHaveBeenCalledWith("<svg id='a'/>");
    expect(get).not.toHaveBeenCalled();
  });

  it("keeps a slot's previous raster on screen while an edit's new raster is produced, then drops the old markup's raster", () => {
    settle([request({ markup: "<svg id='before'/>" })]);

    expect(paint([request({ markup: "<svg id='after'/>" })])).toEqual([canvases[0]]);
    paint([request({ markup: "<svg id='after'/>" })]);

    expect(paint([request({ markup: "<svg id='after'/>" })])).toEqual([canvases[1]]);
    expect(canvases[0]).toMatchObject({ width: 0, height: 0 });
  });

  it("paints the vector image where a raster cannot stand in", () => {
    const markup = "<svg id='a'/>";
    settle([request({ markup })]);

    const zoomedPastLargestTier = request({ markup, density: 100 });
    const proportionsChanged = request({ markup, height: 90 });
    paint([zoomedPastLargestTier, proportionsChanged]);
    const [vector, stretched] = paint([zoomedPastLargestTier, proportionsChanged]);

    expect(vector).toBe(images.get(markup, () => undefined));
    expect(stretched).toBe(vector);
  });

  it("decodes only a few images at once however many frames are visible", () => {
    const frames = ["a", "b", "c", "d"].map((id): RasterRequest => request({ markup: `<svg id='${id}'/>`, slot: id }));
    const get = vi.spyOn(images, "get");

    paint(frames);

    expect(new Set(get.mock.calls.map(([markup]) => markup)).size).toBe(2);

    settle(frames);
    settle(frames);

    expect(paint(frames).every((drawn) => drawn !== null)).toBe(true);
  });

  it("drops rasters that the latest paint no longer asks for once over budget, never the ones it does", () => {
    const frame = (id: string): RasterRequest => request({ markup: `<svg id='${id}'/>`, slot: id });
    const [a, b, c] = [frame("a"), frame("b"), frame("c")];

    settle([a, b]);
    settle([b, c]);

    expect(canvases[0]).toMatchObject({ width: 0, height: 0 });
    expect(paint([b, c])).toEqual([canvases[1], canvases[2]]);
  });
});
