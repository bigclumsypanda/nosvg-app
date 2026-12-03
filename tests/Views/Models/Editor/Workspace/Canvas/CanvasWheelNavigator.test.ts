import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CanvasWheelNavigator } from "@/Views/Models/Editor/Workspace/Canvas/CanvasWheelNavigator";

const frames: FrameRequestCallback[] = [];

function runFrames(count = 50): void
{
  for (let index = 0; index < count && frames.length > 0; index += 1) {
    frames.shift()?.(0);
  }
}

function wheel(overrides: Partial<Parameters<CanvasWheelNavigator["wheel"]>[0]>)
{
  return { deltaX: 0, deltaY: 0, deltaMode: 0, clientX: 110, clientY: 60, ctrlKey: false, metaKey: false, shiftKey: false, ...overrides };
}

function setup(zoomsOnPlainWheel = false)
{
  let zoom = 1;
  const pans: { x: number; y: number }[] = [];
  const anchors: { x: number; y: number }[] = [];

  const navigator = new CanvasWheelNavigator({
    zoomAt: (anchor, factor) => {
      zoom *= factor;
      anchors.push(anchor);
    },
    panBy: (delta) => pans.push(delta),
    zoomsOnPlainWheel: () => zoomsOnPlainWheel,
    origin: () => ({ x: 10, y: 10 }),
  });

  return { navigator, zoom: () => zoom, pans, anchors };
}

describe("CanvasWheelNavigator", () => {
  beforeEach(() => {
    frames.length = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("zooms a pinch in proportion to finger travel, not per event", () => {
    const many = setup();
    const few = setup();

    for (let index = 0; index < 20; index += 1) {
      many.navigator.wheel(wheel({ ctrlKey: true, deltaY: -1 }));
    }

    few.navigator.wheel(wheel({ ctrlKey: true, deltaY: -10 }));
    few.navigator.wheel(wheel({ ctrlKey: true, deltaY: -10 }));
    runFrames();

    expect(many.zoom()).toBeCloseTo(few.zoom(), 5);
    expect(many.zoom()).toBeCloseTo(Math.exp(0.2), 5);
    expect(many.anchors.at(-1)).toEqual({ x: 100, y: 50 });
  });

  it("caps one coarse wheel notch and glides it in over several frames", () => {
    const { navigator, zoom } = setup(true);

    navigator.wheel(wheel({ deltaY: -1000 }));
    frames.shift()?.(0);

    const afterFirstFrame = zoom();

    runFrames();

    expect(afterFirstFrame).toBeGreaterThan(1);
    expect(afterFirstFrame).toBeLessThan(zoom());
    expect(zoom()).toBeCloseTo(Math.exp(0.25), 3);
  });

  it("pans on a plain wheel with other tools, sideways with Shift", () => {
    const { navigator, pans } = setup(false);

    navigator.wheel(wheel({ deltaX: 3, deltaY: 4 }));
    navigator.wheel(wheel({ deltaY: 5, shiftKey: true }));
    runFrames();

    expect(pans).toEqual([{ x: -8, y: -4 }]);
  });

  it("does not zoom twice while WebKit reports the pinch as a gesture", () => {
    const { navigator, zoom } = setup();

    navigator.gestureStart();
    navigator.gestureChange(1.5, { x: 50, y: 50 });
    navigator.wheel(wheel({ ctrlKey: true, deltaY: -20 }));
    runFrames();
    navigator.gestureEnd();

    expect(zoom()).toBeCloseTo(Math.exp(0.25), 3);
  });
});
