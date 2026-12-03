import { describe, expect, it, vi } from "vitest";

import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { FramePaintCache } from "@/Views/Models/Editor/Workspace/Canvas/FramePaintCache";
import { fixtureManifest } from "@test/TransactionFixtures";

function contentOf(artwork: string): FrameContent
{
  return { manifest: fixtureManifest(), artwork, preview: null, references: {} };
}

describe("FramePaintCache", () => {
  const sortingLayers: readonly SortingLayer[] = [{ id: "default", name: "Default" }];
  const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>`;

  it("repaints only the frames whose content or sorting layers changed", () => {
    const paint = vi.spyOn(DrawOrderRendering, "markup");
    const cache = new FramePaintCache();
    const untouched = contentOf(artwork);
    const edited = contentOf(artwork);

    cache.markup(untouched, sortingLayers);
    cache.markup(edited, sortingLayers);
    paint.mockClear();

    expect(cache.markup(untouched, sortingLayers)).toContain("<rect");
    expect(paint).not.toHaveBeenCalled();

    cache.markup(contentOf(artwork), sortingLayers);
    cache.markup(untouched, [...sortingLayers]);

    expect(paint).toHaveBeenCalledTimes(2);
    paint.mockRestore();
  });
});
