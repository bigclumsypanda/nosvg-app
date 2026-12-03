import { describe, expect, it } from "vitest";

import { DrawingCameraBounds } from "@/Views/Models/Editor/Drawing/Models/DrawingCameraBounds";

const VIEWPORT = { width: 800, height: 600 };
const RECT = { x: 0, y: 0, width: 400, height: 300 };

describe("DrawingCameraBounds", () => {
  it("never zooms out past the frame's own fit", () => {
    const minimum = DrawingCameraBounds.minimumZoom({ viewport: VIEWPORT, rect: RECT }) ?? 0;
    const clamped = DrawingCameraBounds.clamp({ zoom: 0.05, pan: { x: 0, y: 0 } }, { viewport: VIEWPORT, rect: RECT });

    expect(minimum).toBeGreaterThan(0);
    expect(clamped.zoom).toBeCloseTo(minimum, 5);
  });

  it("keeps a zoom the user already chose", () => {
    const clamped = DrawingCameraBounds.clamp({ zoom: 6, pan: { x: 0, y: 0 } }, { viewport: VIEWPORT, rect: RECT });

    expect(clamped.zoom).toBe(6);
  });

  it("centers an axis the frame already fits on", () => {
    const clamped = DrawingCameraBounds.clamp({ zoom: 1, pan: { x: -5000, y: -5000 } }, { viewport: VIEWPORT, rect: RECT });
    const center = { x: (VIEWPORT.width / 2 - clamped.pan.x) / clamped.zoom, y: (VIEWPORT.height / 2 - clamped.pan.y) / clamped.zoom };

    expect(center.x).toBeCloseTo(RECT.width / 2, 5);
    expect(center.y).toBeCloseTo(RECT.height / 2, 5);
  });

  it("holds the viewport inside the frame once it is zoomed in", () => {
    const clamped = DrawingCameraBounds.clamp({ zoom: 8, pan: { x: 9000, y: 9000 } }, { viewport: VIEWPORT, rect: RECT });
    const center = { x: (VIEWPORT.width / 2 - clamped.pan.x) / clamped.zoom, y: (VIEWPORT.height / 2 - clamped.pan.y) / clamped.zoom };

    expect(center.x).toBeCloseTo(RECT.x + VIEWPORT.width / 16, 5);
    expect(center.y).toBeCloseTo(RECT.y + VIEWPORT.height / 16, 5);
  });

  it("leaves the camera alone when the viewport has no size yet", () => {
    const camera = { zoom: 1, pan: { x: 3, y: 4 } };

    expect(DrawingCameraBounds.clamp(camera, { viewport: { width: 0, height: 0 }, rect: RECT })).toBe(camera);
  });
});
