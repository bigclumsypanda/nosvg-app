import { describe, expect, it } from "vitest";

import { DEFAULT_CAMERA } from "@/Domain/Geometry/Config/CameraDefaults";

import { PreviewCamera } from "@/Views/Models/Editor/Preview/PreviewCamera";

describe("PreviewCamera", () => {
  it("keeps the document point under a pointer-anchored zoom", () => {
    const next = PreviewCamera.zoomAtPoint({
      camera: { zoom: 1, pan: { x: 0, y: 0 } },
      factor: 2,
      anchor: { x: 100, y: 80 },
    });

    expect(next).toEqual({ zoom: 2, pan: { x: -100, y: -80 } });

    expect({ x: next.pan.x + 100 * next.zoom, y: next.pan.y + 80 * next.zoom }).toEqual({
      x: 100,
      y: 80,
    });
  });

  it("clamps unusable zoom and pan values without touching document state", () => {
    expect(PreviewCamera.clamp({ zoom: Number.POSITIVE_INFINITY, pan: { x: Number.NaN, y: 1e20 } })).toEqual({ zoom: 1, pan: { x: 0, y: 10_000_000 } });

    expect(PreviewCamera.panBy(DEFAULT_CAMERA, { x: 12, y: -8 })).toEqual({
      zoom: 1,
      pan: { x: 12, y: -8 },
    });
  });
});
