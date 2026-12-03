import { describe, expect, it } from "vitest";

import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import {
  BASELINE_HEIGHT,
  BASELINE_WIDTH,
  isWithinChannelBudget,
  MEAN_ABS_CHANNEL_BUDGET,
  meanAbsChannelDiff,
  PRODUCT_SUBSET_FEATURES,
  PRODUCT_SUBSET_FIXTURE,
} from "@test/Rendering/canonical-comparison";

describe("canonical comparison policy (product subset)", () => {
  it("covers every product-subset feature in a single fixture", () => {
    expect(PRODUCT_SUBSET_FEATURES).toEqual([
      "gradient",
      "pattern",
      "clip",
      "mask",
      "filter",
      "marker",
      "text",
    ]);

    for (
      const marker of [
        "linearGradient",
        "<pattern",
        "clipPath",
        "<mask",
        "<filter",
        "<marker",
        "<text",
      ]
    ) {
      expect(PRODUCT_SUBSET_FIXTURE).toContain(marker);
    }
  });

  it("pins the cross-engine channel budget shared with the native side", () => {
    expect(MEAN_ABS_CHANNEL_BUDGET).toBe(2.0);
    const pixels = new Uint8Array([10, 20, 30, 255]);
    expect(meanAbsChannelDiff(pixels, new Uint8Array(pixels))).toBe(0);
    expect(isWithinChannelBudget(pixels, new Uint8Array(pixels))).toBe(true);
    const drifted = new Uint8Array([12, 20, 30, 255]);
    expect(meanAbsChannelDiff(pixels, drifted)).toBeCloseTo(0.5);
    expect(isWithinChannelBudget(pixels, drifted)).toBe(true);
    const inverted = new Uint8Array(pixels.map((value) => 255 - value));
    expect(isWithinChannelBudget(pixels, inverted)).toBe(false);
  });

  it("renders the subset fixture through the typed port with engine identity", async () => {
    const bridge = new MockNativeBridge();

    const result = await bridge.renderPng({
      svg: PRODUCT_SUBSET_FIXTURE,
      sanitized: true,
      revision: 1,
      width: BASELINE_WIDTH,
      height: BASELINE_HEIGHT,
      purpose: "test",
    });

    expect(result.bytes.slice(0, 4)).toEqual(new Uint8Array([137, 80, 78, 71]));
    expect(result).toMatchObject({ width: BASELINE_WIDTH, height: BASELINE_HEIGHT });
    expect(result.engineCompatibilityKey).toBe(RENDER_ENGINE_COMPATIBILITY_KEY);
    expect(result.warnings).toEqual([]);
  });

  it("refuses the subset fixture without the sanitizer trust assertion", async () => {
    const bridge = new MockNativeBridge();

    await expect(bridge.renderPng({
      svg: PRODUCT_SUBSET_FIXTURE,
      sanitized: false,
      revision: 1,
      width: BASELINE_WIDTH,
      height: BASELINE_HEIGHT,
    })).rejects.toMatchObject({ name: "RenderError", code: "input_not_sanitized" });
  });

  it("surfaces canonical incompatibility at ingestion via the compat gate", async () => {
    const bridge = new MockNativeBridge();

    await expect(bridge.compatGate(PRODUCT_SUBSET_FIXTURE)).resolves.toMatchObject({
      status: "ok",
    });

    await expect(bridge.compatGate("<foo/>")).resolves.toMatchObject({ status: "degraded" });
  });
});
