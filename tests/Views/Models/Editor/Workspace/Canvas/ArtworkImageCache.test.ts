import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ArtworkImageCache } from "@/Views/Models/Editor/Workspace/Canvas/ArtworkImageCache";

class FakeImage
{
  complete = true;
  naturalWidth = 1;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  set src(_url: string)
  {
    this.complete = true;
  }
}

describe("ArtworkImageCache", () => {
  const revoked: string[] = [];

  beforeEach(() => {
    revoked.length = 0;
    let counter = 0;
    vi.stubGlobal("Image", FakeImage);

    vi.stubGlobal("URL", {
      createObjectURL: (): string => `blob:${counter++}`,
      revokeObjectURL: (url: string): void => {
        revoked.push(url);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("evicts beyond its bound by default", () => {
    const cache = new ArtworkImageCache(2);

    for (const markup of ["<svg id='a'/>", "<svg id='b'/>", "<svg id='c'/>"]) {
      cache.get(markup, () => undefined);
    }

    expect(revoked).toEqual(["blob:0"]);
  });

  it("frees a decoded image on release, and the slot that still showed it", () => {
    const cache = new ArtworkImageCache();
    const markup = "<svg id='a'/>";

    cache.getLatest("frame", markup, () => undefined);
    cache.release(markup);

    expect(revoked).toEqual(["blob:0"]);
    expect(cache.getLatest("frame", "<svg id='b'/>", () => undefined)).toBeNull();
  });
});
