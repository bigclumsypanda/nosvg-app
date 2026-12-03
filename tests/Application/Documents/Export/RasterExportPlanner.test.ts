import { describe, expect, it } from "vitest";

import { RASTER_EXPORT_LIMITS } from "@/Application/Documents/Config/RasterExportLimits";
import { RasterDimensionMath } from "@/Application/Documents/Export/RasterDimensionMath";
import { RasterExportPlanner } from "@/Application/Documents/Export/RasterExportPlanner";
import { RasterExportValidationError } from "@/Application/Documents/Export/RasterExportValidationError";

const SOURCE = {
  bounds: { x: 10, y: 20, width: 100, height: 50 },
  preferredDimensions: { width: 200, height: 100 },
} as const;

function expectRasterError(action: () => void, expected: Record<string, unknown>): void
{
  try {
    action();
    throw new Error("expected raster export validation to fail");
  } catch (error) {
    expect(error).toMatchObject(expected);
  }
}

describe("shared raster export settings", () => {
  it("uses preferred document dimensions for 1x and doubles them for 2x", () => {
    expect(RasterExportPlanner.plan(SOURCE)).toMatchObject({ width: 200, height: 100 });

    expect(RasterExportPlanner.plan(SOURCE, { scalePreset: "1x" })).toMatchObject({
      width: 200,
      height: 100,
    });

    expect(RasterExportPlanner.plan(SOURCE, { scalePreset: "2x" })).toMatchObject({
      width: 400,
      height: 200,
    });
  });

  it("honors exact dimensions and derives a linked axis from the source aspect", () => {
    expect(RasterExportPlanner.plan(SOURCE, { width: 321, height: 123 })).toMatchObject({
      width: 321,
      height: 123,
    });

    expect(RasterExportPlanner.plan(SOURCE, { width: 101 })).toMatchObject({
      width: 101,
      height: 51,
    });

    expect(RasterExportPlanner.plan(SOURCE, { height: 25 })).toMatchObject({
      width: 50,
      height: 25,
    });
  });

  it("keeps the missing axis independent when aspect locking is disabled", () => {
    expect(RasterExportPlanner.plan(SOURCE, { width: 300, aspectLocked: false })).toMatchObject({
      width: 300,
      height: 100,
    });
  });

  it("applies padding to the source before calculating output pixels", () => {
    const plan = RasterExportPlanner.plan({ bounds: { x: 10, y: 20, width: 100, height: 50 } }, { scalePreset: "1x", padding: 5 });

    expect(plan).toMatchObject({
      width: 110,
      height: 60,
      sourceBounds: { x: 5, y: 15, width: 110, height: 60 },
    });

    expect(RasterExportPlanner.plan(SOURCE, { scalePreset: "1x", padding: 5 })).toMatchObject({
      width: 220,
      height: 120,
    });
  });

  it("uses a half-up deterministic rounding rule", () => {
    expect(RasterDimensionMath.round(50.5)).toBe(51);
    expect(RasterDimensionMath.round(50.499)).toBe(50);
    expect(RasterDimensionMath.round(0.1)).toBe(1);
  });

  it("refuses dimension, pixel, memory, bounds, and background violations before rendering", () => {
    expect(() => RasterExportPlanner.plan(SOURCE, { width: RASTER_EXPORT_LIMITS.maxDimension + 1 })).toThrowError(RasterExportValidationError);

    expectRasterError(() => RasterExportPlanner.plan(SOURCE, { width: 12_000, height: 6_000 }), {
      code: "max_pixels",
    });

    expectRasterError(() => RasterExportPlanner.plan(SOURCE, { width: 6_000, height: 6_000 }), {
      code: "max_memory",
    });

    expectRasterError(() => RasterExportPlanner.plan({ bounds: { x: 0, y: 0, width: 0, height: 10 } }), {
      code: "empty_bounds",
      messageKey: "emptyBounds",
    });

    expectRasterError(() => RasterExportPlanner.plan(SOURCE, { background: { kind: "solid", color: "red" } }), { code: "invalid_background" });
  });

  it("includes pixmap, encoder, and fixed overhead in the memory estimate", () => {
    expect(RasterDimensionMath.estimateMemoryBytes({ width: 10, height: 20 })).toBe(10 * 20 * 8 + RASTER_EXPORT_LIMITS.fixedOverheadBytes);
  });
});
