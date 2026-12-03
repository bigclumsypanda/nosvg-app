import { describe, expect, it } from "vitest";

import { ExportJobTracker } from "@/Application/Documents/Export/ExportJobTracker";
import { LayeredAssetExporter } from "@/Application/Documents/Export/Layered/LayeredAssetExporter";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import { AseEncoder } from "@/Infrastructure/Export/Aseprite/Models/AseEncoder";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { AseFileValidator } from "../AseFileValidator";

function testSurface(nodePath: readonly number[], overrides: Partial<LayeredExportSurface> = {}): LayeredExportSurface
{
  return {
    sourceLayerId: "",
    name: "",
    visible: true,
    locked: false,
    empty: false,
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    bytes: new Uint8Array([1, 2, 3, 255]),
    encoding: "rgba8",
    nodePath,
    ...overrides,
  };
}

function nestedFixture(): { plan: LayeredExportPlan; surfaces: LayeredExportSurface[]; baseBytes: Uint8Array; topBytes: Uint8Array }
{
  const viewBox = { minX: 0, minY: 0, width: 8, height: 6 };
  const baseBytes = new Uint8Array(4 * 4 * 4).fill(0).map((_, index) => (index % 4 === 3 ? 255 : index % 251));
  const topBytes = new Uint8Array([10, 20, 30, 128, 40, 50, 60, 128, 70, 80, 90, 128, 100, 110, 120, 128]);

  const plan: LayeredExportPlan = {
    revision: 5,
    layerIds: ["base", "group"],
    canvas: { width: 8, height: 6, viewBox, scaleX: 1, scaleY: 1 },
    roots: [
      { kind: "raster", sourceLayerId: "base", name: "Base", visible: true, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
      {
        kind: "group",
        sourceLayerId: "group",
        name: "G ρ",
        visible: true,
        locked: true,
        children: [
          { kind: "raster", sourceLayerId: "top", name: "Top ✓", visible: false, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
          { kind: "raster", sourceLayerId: "void", name: "Void", visible: true, locked: true, fragmentSvg: "", empty: true, fragmentIndex: 0 },
        ],
      },
    ],
    warnings: [],
    viewBox,
    bounds: null,
    rasterCount: 3,
    estimatedMemoryBytes: 1024,
    compositeFragmentSvg: "",
  };

  const surfaces = [
    testSurface([0], { sourceLayerId: "base", name: "Base", width: 4, height: 4, bytes: baseBytes }),
    testSurface([1, 0], { sourceLayerId: "top", name: "Top ✓", visible: false, x: 3, y: 2, width: 2, height: 2, bytes: topBytes }),
    testSurface([1, 1], { sourceLayerId: "void", name: "Void", locked: true, empty: true, width: 0, height: 0, bytes: new Uint8Array() }),
  ];

  return { plan, surfaces, baseBytes, topBytes };
}

async function encodeFixture(fixture: ReturnType<typeof nestedFixture>): Promise<Uint8Array>
{
  return new AseEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: null, suggestedName: "sprite.aseprite" });
}

describe("Aseprite encoder", () => {
  it("writes a valid single-frame 32-bit file", async () => {
    const parsed = AseFileValidator.parse(await encodeFixture(nestedFixture()));

    expect(parsed.frames).toBe(1);
    expect(parsed.width).toBe(8);
    expect(parsed.height).toBe(6);
    expect(parsed.depth).toBe(32);
    expect(parsed.flags).toBe(3);
    expect(parsed.frameDuration).toBe(100);
    expect(parsed.profileType).toBe(1);
    expect(parsed.chunkCount).toBe(parsed.layers.length + parsed.cels.length + 1);
  });

  it("keeps back-to-front paint order with nesting levels and unicode names", async () => {
    const parsed = AseFileValidator.parse(await encodeFixture(nestedFixture()));

    expect(parsed.layers.map((layer) => layer.name)).toEqual(["Base", "G ρ", "Top ✓", "Void"]);
    expect(parsed.layers.map((layer) => layer.type)).toEqual([0, 1, 0, 0]);
    expect(parsed.layers.map((layer) => layer.level)).toEqual([0, 0, 1, 1]);
    expect(parsed.layers.every((layer) => layer.opacity === 255 && layer.blendMode === 0)).toBe(true);
  });

  it("maps visibility and locks to layer flags", async () => {
    const parsed = AseFileValidator.parse(await encodeFixture(nestedFixture()));
    const flags = new Map(parsed.layers.map((layer) => [layer.name, layer.flags]));

    expect(flags.get("Base")).toBe(0x01 | 0x02);
    expect(flags.get("G ρ")).toBe(0x01 | 0x04);
    expect(flags.get("Top ✓")).toBe(0x02);
    expect(flags.get("Void")).toBe(0x01 | 0x04);
  });

  it("stores exact zlib pixels with crop offsets and skips cels for empty layers", async () => {
    const fixture = nestedFixture();
    const parsed = AseFileValidator.parse(await encodeFixture(fixture));

    expect(parsed.cels).toHaveLength(2);
    expect(parsed.cels[0]).toMatchObject({ layerIndex: 0, x: 0, y: 0, width: 4, height: 4, opacity: 255, celType: 2, zIndex: 0 });
    expect(parsed.cels[0]?.pixels).toEqual(fixture.baseBytes);
    expect(parsed.cels[1]).toMatchObject({ layerIndex: 2, x: 3, y: 2, width: 2, height: 2 });
    expect(parsed.cels[1]?.pixels).toEqual(fixture.topBytes);
  });

  it("rejects oversized canvases, non-RGBA surfaces and corrupt payloads", async () => {
    const fixture = nestedFixture();
    const oversized: LayeredExportPlan = { ...fixture.plan, canvas: { ...fixture.plan.canvas, width: 70_000, height: 10 } };

    await expect(async () => new AseEncoder().encode({ plan: oversized, surfaces: fixture.surfaces, composite: null, suggestedName: "big.aseprite" })).rejects.toThrow(
      "exceeds the 65535-pixel format limit",
    );

    const rgba = [{ ...fixture.surfaces[0]!, encoding: "png" as const, bytes: new Uint8Array([137, 80, 78, 71]) }];
    await expect(async () => new AseEncoder().encode({ plan: fixture.plan, surfaces: rgba, composite: null, suggestedName: "sprite.aseprite" })).rejects.toThrow("needs straight RGBA surfaces");

    const short = [{ ...fixture.surfaces[0]!, bytes: new Uint8Array(4) }];
    await expect(async () => new AseEncoder().encode({ plan: fixture.plan, surfaces: short, composite: null, suggestedName: "sprite.aseprite" })).rejects.toThrow("has 4 bytes for a 4×4 surface");

    await expect(async () => new AseEncoder().encode({ plan: fixture.plan, surfaces: [], composite: null, suggestedName: "sprite.aseprite" })).rejects.toThrow("has no rendered surface");
  });

  it("rejects corrupt archives in the validator", async () => {
    const bytes = await encodeFixture(nestedFixture());
    const badMagic = bytes.slice();
    badMagic[5] = 0x00;

    expect(() => AseFileValidator.parse(badMagic)).toThrow("bad header magic");

    const truncated = bytes.slice(0, 64);
    expect(() => AseFileValidator.parse(truncated)).toThrow();

    const badSize = bytes.slice();
    new DataView(badSize.buffer).setUint32(0, 999, true);
    expect(() => AseFileValidator.parse(badSize)).toThrow("declares 999 bytes");

    const dirtyReserved = bytes.slice();
    dirtyReserved[127] = 0x01;
    expect(() => AseFileValidator.parse(dirtyReserved)).toThrow("header future is not zeroed");

    const badFlags = bytes.slice();
    badFlags[128 + 16 + 4 + 2] = (badFlags[128 + 16 + 4 + 2] ?? 0) | 0x08;
    expect(() => AseFileValidator.parse(badFlags)).toThrow("unknown flags");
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

    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/dot.aseprite" } });
    let sequence = 0;

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot,
      layerIds: ["dot"],
      format: "aseprite",
      dependencies: { files: bridge, renderer: bridge },
      startJob: () => {
        sequence += 1;

        return ExportJobTracker.start(sequence, undefined, undefined, () => true);
      },
      encoder: new AseEncoder(),
    });

    const stored = bridge.readBinaryFile("/tmp/dot.aseprite") ?? new Uint8Array();

    expect(result.status).toBe("exported");
    expect([...stored.slice(0, 6)]).toEqual([stored.length & 0xff, (stored.length >> 8) & 0xff, (stored.length >> 16) & 0xff, (stored.length >> 24) & 0xff, 0xe0, 0xa5]);

    expect(bridge.calls).toEqual(["pickSaveLayeredAsset", "renderLayerSurface", "saveLayeredAsset"]);

    const parsed = AseFileValidator.parse(stored);
    expect(parsed.layers.map((layer) => layer.name)).toEqual(["Dot"]);
    expect(parsed.cels).toHaveLength(1);
    expect([...parsed.cels[0]!.pixels]).toEqual([255, 0, 0, 255]);
  });
});
