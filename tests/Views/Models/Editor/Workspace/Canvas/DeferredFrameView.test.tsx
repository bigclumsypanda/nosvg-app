import { describe, expect, it, vi } from "vitest";

import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { DeferredFrameView } from "@/Views/Models/Editor/Workspace/Canvas/DeferredFrameView";
import { FramePaintCache } from "@/Views/Models/Editor/Workspace/Canvas/FramePaintCache";
import { fixtureManifest } from "@test/TransactionFixtures";

const SORTING_LAYERS: readonly SortingLayer[] = [{ id: "default", name: "Default" }];
const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>`;

const FRAME = {
  id: "frame-deferred" as FrameId,
  name: "Frame",
  rect: { x: 0, y: 0, width: 8, height: 8 },
  background: { mode: "transparent" },
  content: { manifest: fixtureManifest(), artwork: ARTWORK, preview: null, references: {} },
} as unknown as Frame;

describe("DeferredFrameView", () => {
  it("builds a frame's artwork on first read only, and reports it ready once built or already cached", () => {
    const paint = new FramePaintCache();
    const build = vi.spyOn(DrawOrderRendering, "markup");
    const view = DeferredFrameView.of({ frame: FRAME, active: false, paint, sortingLayers: SORTING_LAYERS, sketch: null });

    expect(view.artworkReady).toBe(false);
    expect(build).not.toHaveBeenCalled();

    expect(view.artwork).toContain("<rect");
    expect(view.artwork).toContain("<rect");
    expect(build).toHaveBeenCalledTimes(1);
    expect(view.artworkReady).toBe(true);

    const rebuilt = DeferredFrameView.of({ frame: FRAME, active: false, paint, sortingLayers: SORTING_LAYERS, sketch: null });

    expect(rebuilt.artworkReady).toBe(true);
    build.mockRestore();
  });
});
