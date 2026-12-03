import { describe, expect, it } from "vitest";

import { CameraRig } from "@/Views/Models/Editor/Preview/CameraRig";

describe("CameraRig", () => {
  it("fits rects centered below a screen-space label and tool bar reserve", () => {
    const camera = CameraRig.fitCamera({ width: 1000, height: 800 }, [{ x: 0, y: 0, width: 800, height: 600 }]);

    expect(camera).not.toBeNull();

    if (camera === null) {
      throw new Error("expected a camera");
    }

    expect(camera.zoom).toBeCloseTo(636 / 600, 5);

    const centerX = (0 + 800 / 2) * camera.zoom + camera.pan.x;
    const centerY = (0 + 600 / 2) * camera.zoom + camera.pan.y;

    expect(centerX).toBeCloseTo(500, 5);
    expect(centerY).toBeCloseTo(400 + 68 / 2, 5);
    expect(camera.pan.y).toBeCloseTo(48 + 68, 5);
  });

  it("returns null without content or viewport", () => {
    expect(CameraRig.fitCamera({ width: 0, height: 800 }, [{ x: 0, y: 0, width: 10, height: 10 }])).toBeNull();
    expect(CameraRig.fitCamera({ width: 800, height: 600 }, [])).toBeNull();
  });

  it("eases monotonically from 0 to 1", () => {
    expect(CameraRig.easeInOutCubic(0)).toBe(0);
    expect(CameraRig.easeInOutCubic(1)).toBe(1);
    expect(CameraRig.easeInOutCubic(0.5)).toBeCloseTo(0.5, 5);

    let previous = 0;

    for (let step = 1; step <= 10; step += 1) {
      const next = CameraRig.easeInOutCubic(step / 10);
      expect(next).toBeGreaterThan(previous);
      previous = next;
    }
  });

  it("interpolates camera endpoints exactly", () => {
    const from = { zoom: 1, pan: { x: 0, y: 0 } };
    const to = { zoom: 2, pan: { x: 100, y: -50 } };

    expect(CameraRig.interpolate(from, to, 0)).toMatchObject({ zoom: 1, pan: { x: 0, y: 0 } });
    expect(CameraRig.interpolate(from, to, 1)).toMatchObject({ zoom: 2, pan: { x: 100, y: -50 } });

    const mid = CameraRig.interpolate(from, to, 0.5);

    expect(mid.zoom).toBeCloseTo(1.5, 5);
    expect(mid.pan.x).toBeCloseTo(50, 5);
  });
});
