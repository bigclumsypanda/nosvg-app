import { describe, expect, it } from "vitest";

import { DOCUMENT_READ_BUDGETS } from "@/Application/Agents/Config/DocumentReadBudgets";
import { DocumentReadRenderDimensions } from "@/Application/Agents/Models/DocumentReadRenderDimensions";

describe("DocumentReadRenderDimensions", () => {
  it("fits a square request inside a wide viewBox without stretching", () => {
    const fitted = DocumentReadRenderDimensions.fit({ width: 128, height: 60 }, { width: 512, height: 512 });

    expect(fitted).toEqual({ logicalWidth: 512, logicalHeight: 240, width: 512, height: 240, clamped: false });
  });

  it("fits a square request inside a tall viewBox without stretching", () => {
    const fitted = DocumentReadRenderDimensions.fit({ width: 60, height: 128 }, { width: 512, height: 512 });

    expect(fitted).toEqual({ logicalWidth: 240, logicalHeight: 512, width: 240, height: 512, clamped: false });
  });

  it("keeps single-side requests proportional", () => {
    const fitted = DocumentReadRenderDimensions.fit({ width: 36, height: 70 }, { width: 200 });

    expect(fitted).toEqual({ logicalWidth: 200, logicalHeight: 389, width: 200, height: 389, clamped: false });
  });

  it("uses the default longest side when no size is requested", () => {
    const fitted = DocumentReadRenderDimensions.fit({ width: 128, height: 60 }, {});

    expect(fitted.width).toBe(DOCUMENT_READ_BUDGETS.renderDefaultLongestSide);
    expect(fitted.height).toBe(360);
    expect(fitted.clamped).toBe(false);
  });

  it.each([
    { viewBox: { width: 1024, height: 1980 }, requested: { width: 1600, height: 3000 } },
    { viewBox: { width: 1024, height: 1100 }, requested: { width: 2000, height: 1200 } },
    { viewBox: { width: 36, height: 70 }, requested: { width: 4000 } },
  ])("shrinks an over-budget request by one factor, keeping the proportions of $viewBox.width×$viewBox.height", ({ viewBox, requested }) => {
    const fitted = DocumentReadRenderDimensions.fit(viewBox, requested);

    expect(Math.max(fitted.width, fitted.height)).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxDimension);
    expect(fitted.width * fitted.height).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxPixels);
    expect(fitted.width / fitted.height).toBeCloseTo(viewBox.width / viewBox.height, 1);
  });

  it("never produces a degenerate raster for an empty viewBox", () => {
    const fitted = DocumentReadRenderDimensions.fit({ width: 0, height: 0 }, { width: 512, height: 512 });

    expect(fitted.width).toBeGreaterThanOrEqual(1);
    expect(fitted.height).toBeGreaterThanOrEqual(1);
  });
});
