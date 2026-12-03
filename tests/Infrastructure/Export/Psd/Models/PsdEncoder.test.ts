import { initializeCanvas, readPsd } from "ag-psd";
import { describe, expect, it } from "vitest";

import { ExportJobTracker } from "@/Application/Documents/Export/ExportJobTracker";
import { LayeredAssetExporter } from "@/Application/Documents/Export/Layered/LayeredAssetExporter";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import { PsdEncoder } from "@/Infrastructure/Export/Psd/Models/PsdEncoder";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

initializeCanvas(() => {
  throw new Error("PSD test read-back must not require a canvas");
}, (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4), colorSpace: "srgb" as const }));

const CANVAS_WIDTH = 8;
const CANVAS_HEIGHT = 6;

type NestedFixture = {
  readonly plan: LayeredExportPlan;
  readonly surfaces: readonly LayeredExportSurface[];
  readonly composite: LayeredExportSurface;
  readonly backgroundBytes: Uint8Array;
  readonly glassBytes: Uint8Array;
  readonly compositeBytes: Uint8Array;
};

function solidRgba(width: number, height: number, r: number, g: number, b: number, a: number): Uint8Array
{
  const bytes = new Uint8Array(width * height * 4);

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    bytes.set([r, g, b, a], pixel * 4);
  }

  return bytes;
}

function testSurface(overrides: Partial<LayeredExportSurface> & { readonly nodePath: readonly number[] }): LayeredExportSurface
{
  return {
    sourceLayerId: "",
    name: "",
    visible: true,
    locked: false,
    empty: false,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    bytes: new Uint8Array(),
    encoding: "rgba8",
    ...overrides,
  };
}

function testRaster(overrides: Partial<Extract<LayeredExportNode, { kind: "raster" }>> & { readonly sourceLayerId: string }): Extract<LayeredExportNode, { kind: "raster" }>
{
  return {
    kind: "raster",
    name: overrides.sourceLayerId,
    visible: true,
    locked: false,
    fragmentSvg: "<svg></svg>",
    empty: false,
    fragmentIndex: 0,
    ...overrides,
  };
}

function nestedFixture(): NestedFixture
{
  const backgroundBytes = solidRgba(CANVAS_WIDTH, CANVAS_HEIGHT, 255, 0, 0, 255);
  const glassBytes = new Uint8Array([10, 20, 30, 128, 40, 50, 60, 128, 70, 80, 90, 128, 100, 110, 120, 128]);
  const compositeBytes = solidRgba(CANVAS_WIDTH, CANVAS_HEIGHT, 255, 0, 0, 255);
  compositeBytes.set([0, 0, 255, 255], (2 * CANVAS_WIDTH + 3) * 4);
  compositeBytes.set([0, 0, 255, 255], (2 * CANVAS_WIDTH + 4) * 4);
  compositeBytes.set([0, 0, 255, 255], (3 * CANVAS_WIDTH + 3) * 4);
  compositeBytes.set([0, 0, 255, 255], (3 * CANVAS_WIDTH + 4) * 4);

  const viewBox = { minX: 0, minY: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT };

  const plan: LayeredExportPlan = {
    revision: 5,
    layerIds: ["bg", "facade"],
    canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT, viewBox, scaleX: 1, scaleY: 1 },
    roots: [
      testRaster({ sourceLayerId: "bg", name: "Background" }),
      {
        kind: "group",
        sourceLayerId: "facade",
        name: "Naïve façade ✓",
        visible: true,
        locked: true,
        children: [
          testRaster({ sourceLayerId: "glass", name: "Glass", visible: false }),
          testRaster({ sourceLayerId: "void", name: "Void", fragmentSvg: "", empty: true }),
        ],
      },
    ],
    warnings: [],
    viewBox,
    bounds: null,
    rasterCount: 3,
    estimatedMemoryBytes: 1024,
    compositeFragmentSvg: "<svg></svg>",
  };

  const surfaces = [
    testSurface({ nodePath: [0], sourceLayerId: "bg", name: "Background", width: CANVAS_WIDTH, height: CANVAS_HEIGHT, bytes: backgroundBytes }),
    testSurface({ nodePath: [1, 0], sourceLayerId: "glass", name: "Glass", visible: false, x: 3, y: 2, width: 2, height: 2, bytes: glassBytes }),
    testSurface({ nodePath: [1, 1], sourceLayerId: "void", name: "Void", empty: true }),
  ];

  const composite = testSurface({ nodePath: [], name: "Composite", width: CANVAS_WIDTH, height: CANVAS_HEIGHT, bytes: compositeBytes });

  return { plan, surfaces, composite, backgroundBytes, glassBytes, compositeBytes };
}

async function encodeFixture(fixture: NestedFixture): Promise<Uint8Array>
{
  return new PsdEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: fixture.composite, suggestedName: "house.psd" });
}

function readFixture(bytes: Uint8Array)
{
  return readPsd(bytes.slice().buffer, { useImageData: true });
}

function pixelBytes(data: ArrayLike<number> | undefined): Uint8Array
{
  return Uint8Array.from(data ?? []);
}

describe("PSD encoder", () => {
  it("writes a standard 8-bit RGB PSD version 1", async () => {
    const bytes = await encodeFixture(nestedFixture());

    expect([...bytes.slice(0, 6)]).toEqual([0x38, 0x42, 0x50, 0x53, 0x00, 0x01]);
  });

  it("orders children top-to-bottom as in the Photoshop panel", async () => {
    const psd = readFixture(await encodeFixture(nestedFixture()));

    expect(psd.width).toBe(CANVAS_WIDTH);
    expect(psd.height).toBe(CANVAS_HEIGHT);
    expect(psd.children?.map((child) => child.name)).toEqual(["Naïve façade ✓", "Background"]);
    expect(psd.children?.[0]?.children?.map((child) => child.name)).toEqual(["Void", "Glass"]);
  });

  it("preserves bounds, visibility, locks and raw pixels without Canvas premultiplication", async () => {
    const fixture = nestedFixture();
    const psd = readFixture(await encodeFixture(fixture));
    const background = psd.children?.[1];
    const group = psd.children?.[0];
    const glass = group?.children?.[1];

    expect(background?.left).toBe(0);
    expect(background?.top).toBe(0);
    expect(background?.blendMode).toBe("normal");
    expect(background?.opacity).toBe(1);
    expect(background?.hidden).toBe(false);
    expect(background?.protected).toBeUndefined();
    expect(background?.imageData?.width).toBe(CANVAS_WIDTH);
    expect(background?.imageData?.height).toBe(CANVAS_HEIGHT);
    expect(pixelBytes(background?.imageData?.data)).toEqual(fixture.backgroundBytes);

    expect(group?.hidden).toBe(false);
    expect(group?.protected).toEqual({ transparency: true, composite: true, position: true });
    expect(group?.imageData).toBeUndefined();

    expect(glass?.hidden).toBe(true);
    expect(glass?.left).toBe(3);
    expect(glass?.top).toBe(2);
    expect(glass?.imageData?.width).toBe(2);
    expect(glass?.imageData?.height).toBe(2);
    expect(pixelBytes(glass?.imageData?.data)).toEqual(fixture.glassBytes);
  });

  it("round-trips empty layers without inventing pixels", async () => {
    const psd = readFixture(await encodeFixture(nestedFixture()));
    const empty = psd.children?.[0]?.children?.[0];

    expect(empty?.name).toBe("Void");
    expect(empty?.imageData).toBeUndefined();
  });

  it("embeds the canonical composite as the merged preview", async () => {
    const fixture = nestedFixture();
    const psd = readFixture(await encodeFixture(fixture));

    expect(psd.imageData?.width).toBe(CANVAS_WIDTH);
    expect(psd.imageData?.height).toBe(CANVAS_HEIGHT);
    expect(pixelBytes(psd.imageData?.data)).toEqual(fixture.compositeBytes);
  });

  it("pads a trimmed composite back to the full canvas", async () => {
    const fixture = nestedFixture();
    const block = new Uint8Array([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]);
    const trimmed = testSurface({ nodePath: [], name: "Composite", x: 3, y: 2, width: 2, height: 2, bytes: block });
    const bytes = await new PsdEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: trimmed, suggestedName: "house.psd" });
    const psd = readFixture(bytes);
    const data = psd.imageData?.data;

    expect(psd.imageData?.width).toBe(CANVAS_WIDTH);
    expect(psd.imageData?.height).toBe(CANVAS_HEIGHT);
    expect(pixelBytes(data?.slice(0, 4))).toEqual(new Uint8Array([0, 0, 0, 0]));
    expect(pixelBytes(data?.slice((2 * CANVAS_WIDTH + 3) * 4, (2 * CANVAS_WIDTH + 3) * 4 + 4))).toEqual(new Uint8Array([1, 2, 3, 255]));
    expect(pixelBytes(data?.slice((3 * CANVAS_WIDTH + 4) * 4, (3 * CANVAS_WIDTH + 4) * 4 + 4))).toEqual(new Uint8Array([10, 11, 12, 255]));
  });

  it("writes a transparent preview when the composite is missing or empty", async () => {
    const fixture = nestedFixture();
    const without = await new PsdEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: null, suggestedName: "house.psd" });
    const emptyComposite = testSurface({ nodePath: [], name: "Composite", empty: true });
    const empty = await new PsdEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: emptyComposite, suggestedName: "house.psd" });

    for (const bytes of [without, empty]) {
      const preview = readFixture(bytes).imageData;

      expect(preview?.width).toBe(CANVAS_WIDTH);
      expect(preview?.height).toBe(CANVAS_HEIGHT);
      expect(pixelBytes(preview?.data).every((value) => value === 0)).toBe(true);
    }
  });

  it("rejects canvases beyond the Photoshop v1 limit before encoding", async () => {
    const fixture = nestedFixture();

    const oversized: LayeredExportPlan = {
      ...fixture.plan,
      canvas: { ...fixture.plan.canvas, width: 30_001, height: 10 },
    };

    await expect(async () => new PsdEncoder().encode({ plan: oversized, surfaces: fixture.surfaces, composite: null, suggestedName: "big.psd" })).rejects.toThrow(
      "exceeds the Photoshop v1 30000-pixel limit",
    );
  });

  it("rejects non-RGBA surfaces instead of writing corrupt pixels", async () => {
    const fixture = nestedFixture();
    const pngComposite = testSurface({ nodePath: [], name: "Composite", width: 1, height: 1, bytes: new Uint8Array([137, 80, 78, 71]), encoding: "png" });

    await expect(async () => new PsdEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: pngComposite, suggestedName: "house.psd" })).rejects.toThrow(
      "needs straight RGBA surfaces",
    );
  });

  it("fails fast when a layer has no rendered surface", async () => {
    const fixture = nestedFixture();

    await expect(async () => new PsdEncoder().encode({ plan: fixture.plan, surfaces: [], composite: null, suggestedName: "house.psd" })).rejects.toThrow("has no rendered surface");
  });

  it("exports end to end through the shared exporter and mock native boundary", async () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">
      <g data-nosvg-id="dot" id="dot"><rect id="dot-rect" x="0" y="0" width="1" height="1"/></g>
    </svg>`;

    const snapshot: DocumentSnapshot = {
      id: "123e4567-e89b-12d3-a456-426614174000" as DocumentSnapshot["id"],
      revision: 5,
      manifest: MockDocumentStore.createManifest({ document: { name: "Dot" }, layers: { dot: { name: "Dot" } } }),
      artwork,
      preview: null,
      references: {},
    };

    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/dot.psd" } });
    let sequence = 0;

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot,
      layerIds: ["dot"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: () => {
        sequence += 1;

        return ExportJobTracker.start(sequence, undefined, undefined, () => true);
      },
      encoder: new PsdEncoder(),
    });

    const stored = bridge.readBinaryFile("/tmp/dot.psd");

    expect(result.status).toBe("exported");
    expect(result.format).toBe("psd");
    expect([...(stored ?? new Uint8Array()).slice(0, 4)]).toEqual([0x38, 0x42, 0x50, 0x53]);

    const psd = readFixture(stored ?? new Uint8Array());
    expect(psd.children?.map((child) => child.name)).toEqual(["Dot"]);
    expect(pixelBytes(psd.imageData?.data)).toEqual(new Uint8Array([255, 0, 0, 255]));
  });
});
