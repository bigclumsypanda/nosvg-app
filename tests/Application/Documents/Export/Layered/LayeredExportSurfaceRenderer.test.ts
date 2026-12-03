import { describe, expect, it } from "vitest";

import { ExportJobTracker } from "@/Application/Documents/Export/ExportJobTracker";
import { LayeredExportSurfaceRenderer } from "@/Application/Documents/Export/Layered/LayeredExportSurfaceRenderer";
import type { ExportJob } from "@/Application/Documents/Interfaces/ExportJob";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderLayerSurfaceResult } from "@/Application/Ports/Interfaces/RenderLayerSurfaceResult";

function testPlan(compositeFragmentSvg: string): LayeredExportPlan
{
  const viewBox = { minX: 0, minY: 0, width: 8, height: 6 };

  return {
    revision: 5,
    layerIds: ["bg"],
    canvas: { width: 8, height: 6, viewBox, scaleX: 1, scaleY: 1 },
    roots: [],
    warnings: [],
    viewBox,
    bounds: null,
    rasterCount: 0,
    estimatedMemoryBytes: 1,
    compositeFragmentSvg,
  };
}

function testRenderer(result: RenderLayerSurfaceResult, seen: { svg?: string }): RendererAccessPort
{
  return {
    renderPng: () => Promise.reject(new Error("unused")),
    renderLayerSurface: (request) => {
      seen.svg = request.svg;

      return Promise.resolve(result);
    },
  };
}

function testJob(): ExportJob
{
  return ExportJobTracker.start(1, undefined, undefined, () => true);
}

describe("layered export surface renderer", () => {
  it("renders the plan composite fragment at the shared canvas size", async () => {
    const seen: { svg?: string } = {};

    const renderer = testRenderer({
      kind: "content",
      x: 1,
      y: 2,
      width: 4,
      height: 3,
      bytes: new Uint8Array(4 * 3 * 4),
      encoding: "rgba8",
    }, seen);

    const composite = await LayeredExportSurfaceRenderer.renderComposite({
      plan: testPlan("<svg>composite</svg>"),
      renderer,
      encoding: "rgba8",
      job: testJob(),
    });

    expect(seen.svg).toBe("<svg>composite</svg>");
    expect(composite).toMatchObject({ empty: false, x: 1, y: 2, width: 4, height: 3, encoding: "rgba8" });
  });

  it("reports an empty composite without calling the renderer", async () => {
    const seen: { svg?: string } = {};
    const renderer = testRenderer({ kind: "empty" }, seen);

    const composite = await LayeredExportSurfaceRenderer.renderComposite({
      plan: testPlan(""),
      renderer,
      encoding: "rgba8",
      job: testJob(),
    });

    expect(seen.svg).toBeUndefined();
    expect(composite.empty).toBe(true);
    expect(composite.bytes).toHaveLength(0);
  });
});
