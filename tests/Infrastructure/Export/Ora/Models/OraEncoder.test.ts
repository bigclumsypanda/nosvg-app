import { describe, expect, it } from "vitest";

import { ExportJobTracker } from "@/Application/Documents/Export/ExportJobTracker";
import { LayeredAssetExporter } from "@/Application/Documents/Export/Layered/LayeredAssetExporter";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import { OraEncoder } from "@/Infrastructure/Export/Ora/Models/OraEncoder";
import { OraPngDecoder } from "@/Infrastructure/Export/Ora/Models/OraPngDecoder";
import { OraPngEncoder } from "@/Infrastructure/Export/Ora/Models/OraPngEncoder";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { OraArchiveValidator } from "../OraArchiveValidator";

const CANVAS_WIDTH = 8;
const CANVAS_HEIGHT = 6;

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
    bytes: OraPngEncoder.encode(1, 1, new Uint8Array([1, 2, 3, 255])),
    encoding: "png",
    nodePath,
    ...overrides,
  };
}

function nestedFixture(): { plan: LayeredExportPlan; surfaces: LayeredExportSurface[]; composite: LayeredExportSurface; basePng: Uint8Array; block: Uint8Array }
{
  const viewBox = { minX: 0, minY: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT };
  const baseBytes = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 100, 110, 120, 255]);
  const basePng = OraPngEncoder.encode(2, 2, baseBytes);
  const topBytes = new Uint8Array([1, 2, 3, 200, 4, 5, 6, 200, 7, 8, 9, 200, 10, 11, 12, 200]);
  const block = OraPngEncoder.encode(2, 2, topBytes);

  const plan: LayeredExportPlan = {
    revision: 5,
    layerIds: ["base", "group"],
    canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT, viewBox, scaleX: 1, scaleY: 1 },
    roots: [
      { kind: "raster", sourceLayerId: "base", name: "Base", visible: true, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
      {
        kind: "group",
        sourceLayerId: "group",
        name: "G",
        visible: true,
        locked: true,
        children: [
          { kind: "raster", sourceLayerId: "top", name: "Top", visible: false, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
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
    testSurface([0], { sourceLayerId: "base", name: "Base", width: 2, height: 2, bytes: basePng }),
    testSurface([1, 0], { sourceLayerId: "top", name: "Top", visible: false, x: 3, y: 2, width: 2, height: 2, bytes: block }),
    testSurface([1, 1], { sourceLayerId: "void", name: "Void", locked: true, empty: true, width: 0, height: 0, bytes: new Uint8Array() }),
  ];

  const composite = testSurface([], { name: "Composite", x: 3, y: 2, width: 2, height: 2, bytes: block });

  return { plan, surfaces, composite, basePng, block };
}

async function encodeFixture(fixture: ReturnType<typeof nestedFixture>): Promise<Uint8Array>
{
  return new OraEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: fixture.composite, suggestedName: "house.ora" });
}

describe("ORA encoder", () => {
  it("writes a ZIP archive starting with an uncompressed mimetype", async () => {
    const archive = OraArchiveValidator.parse(await encodeFixture(nestedFixture()));

    expect(archive.entries.map((entry) => entry.name)).toEqual([
      "mimetype",
      "stack.xml",
      "data/layer-0001.png",
      "data/layer-0002.png",
      "data/layer-0003.png",
      "mergedimage.png",
      "Thumbnails/thumbnail.png",
    ]);

    OraArchiveValidator.assertMimetype(archive.entries, (name) => archive.fileBytes(name));
    OraArchiveValidator.assertSafeEntryNames(archive.entries);

    for (const entry of archive.entries) {
      expect(entry.method).toBe(0);
    }
  });

  it("maps reversed hierarchy, visibility, locks and offsets into stack.xml", async () => {
    const archive = OraArchiveValidator.parse(await encodeFixture(nestedFixture()));
    const text = new TextDecoder().decode(archive.fileBytes("stack.xml"));
    const root = OraArchiveValidator.parseStackXml(text);
    const stack = root.children[0]!;

    expect(root.attributes).toEqual({ version: "0.0.6", w: "8", h: "6" });
    expect(stack.children.map((child) => child.kind)).toEqual(["stack", "layer"]);
    expect(stack.children[0]?.attributes.name).toBe("G");
    expect(stack.children[0]?.attributes["edit-locked"]).toBeUndefined();
    expect(stack.children[1]?.attributes).toMatchObject({ name: "Base", src: "data/layer-0001.png", x: "0", y: "0", "composite-op": "svg:src-over" });

    const groupChildren = stack.children[0]?.children ?? [];
    expect(groupChildren.map((child) => child.attributes.name)).toEqual(["Void", "Top"]);

    const top = groupChildren.find((child) => child.attributes.name === "Top")!;
    expect(top.attributes).toMatchObject({ src: "data/layer-0002.png", x: "3", y: "2", visibility: "hidden" });

    const empty = groupChildren.find((child) => child.attributes.name === "Void")!;
    expect(empty.attributes).toMatchObject({ src: "data/layer-0003.png", "edit-locked": "true" });

    const sources = [stack.children[1], ...groupChildren].map((child) => child?.attributes.src).sort();
    expect(sources).toEqual(["data/layer-0001.png", "data/layer-0002.png", "data/layer-0003.png"]);
  });

  it("stores canonical layer PNGs without recompressing them", async () => {
    const fixture = nestedFixture();
    const archive = OraArchiveValidator.parse(await encodeFixture(fixture));

    expect(archive.fileBytes("data/layer-0001.png")).toEqual(fixture.basePng);

    const empty = OraPngDecoder.decode(archive.fileBytes("data/layer-0003.png"));
    expect(empty.width).toBe(1);
    expect(empty.height).toBe(1);
    expect([...empty.bytes]).toEqual([0, 0, 0, 0]);
  });

  it("pads the trimmed composite into a full-canvas merged image and thumbnail", async () => {
    const archive = OraArchiveValidator.parse(await encodeFixture(nestedFixture()));
    const merged = OraPngDecoder.decode(archive.fileBytes("mergedimage.png"));

    expect(merged.width).toBe(CANVAS_WIDTH);
    expect(merged.height).toBe(CANVAS_HEIGHT);
    expect([...merged.bytes.slice(0, 4)]).toEqual([0, 0, 0, 0]);
    expect([...merged.bytes.slice((2 * CANVAS_WIDTH + 3) * 4, (2 * CANVAS_WIDTH + 3) * 4 + 4)]).toEqual([1, 2, 3, 200]);
    expect([...merged.bytes.slice((3 * CANVAS_WIDTH + 4) * 4, (3 * CANVAS_WIDTH + 4) * 4 + 4)]).toEqual([10, 11, 12, 200]);

    const thumbnail = OraPngDecoder.decode(archive.fileBytes("Thumbnails/thumbnail.png"));
    expect(thumbnail.width).toBe(CANVAS_WIDTH);
    expect(thumbnail.height).toBe(CANVAS_HEIGHT);
    expect(thumbnail.bytes).toEqual(merged.bytes);
  });

  it("downscales large merged images into the thumbnail box without upscaling small ones", async () => {
    const viewBox = { minX: 0, minY: 0, width: 512, height: 256 };
    const solid = new Uint8Array(512 * 256 * 4).fill(9);

    const plan: LayeredExportPlan = {
      revision: 1,
      layerIds: [],
      canvas: { width: 512, height: 256, viewBox, scaleX: 1, scaleY: 1 },
      roots: [],
      warnings: [],
      viewBox,
      bounds: null,
      rasterCount: 0,
      estimatedMemoryBytes: 1,
      compositeFragmentSvg: "",
    };

    const composite = testSurface([], { name: "Composite", width: 512, height: 256, bytes: OraPngEncoder.encode(512, 256, solid) });
    const bytes = await new OraEncoder().encode({ plan, surfaces: [], composite, suggestedName: "wide.ora" });
    const archive = OraArchiveValidator.parse(bytes);
    const thumbnail = OraPngDecoder.decode(archive.fileBytes("Thumbnails/thumbnail.png"));

    expect(thumbnail.width).toBe(256);
    expect(thumbnail.height).toBe(128);
    expect(thumbnail.bytes.every((value) => value === 9)).toBe(true);
  });

  it("renders transparent merged images when the composite is missing or empty", async () => {
    const fixture = nestedFixture();
    const without = await new OraEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: null, suggestedName: "house.ora" });
    const emptyComposite = testSurface([], { name: "Composite", empty: true, width: 0, height: 0, bytes: new Uint8Array() });
    const empty = await new OraEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: emptyComposite, suggestedName: "house.ora" });

    for (const bytes of [without, empty]) {
      const merged = OraPngDecoder.decode(OraArchiveValidator.parse(bytes).fileBytes("mergedimage.png"));

      expect(merged.width).toBe(CANVAS_WIDTH);
      expect(merged.height).toBe(CANVAS_HEIGHT);
      expect(merged.bytes.every((value) => value === 0)).toBe(true);
    }
  });

  it("writes byte-deterministic output for a given input", async () => {
    const fixture = nestedFixture();
    const first = await encodeFixture(fixture);
    const second = await encodeFixture(fixture);

    expect(second).toEqual(first);
  });

  it("rejects non-PNG surfaces and missing renders instead of corrupting the archive", async () => {
    const fixture = nestedFixture();
    const rgba = { ...fixture.composite, encoding: "rgba8" as const, bytes: new Uint8Array(16) };

    await expect(async () => new OraEncoder().encode({ plan: fixture.plan, surfaces: fixture.surfaces, composite: rgba, suggestedName: "house.ora" })).rejects.toThrow("needs PNG surfaces");
    await expect(async () => new OraEncoder().encode({ plan: fixture.plan, surfaces: [], composite: null, suggestedName: "house.ora" })).rejects.toThrow("no rendered surface");

    const mismatched = [{ ...fixture.surfaces[0]!, width: 5, height: 5 }];
    await expect(async () => new OraEncoder().encode({ plan: fixture.plan, surfaces: mismatched, composite: null, suggestedName: "house.ora" })).rejects.toThrow("declares 5×5 but its PNG is 2×2");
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

    const red = OraPngEncoder.encode(1, 1, new Uint8Array([255, 0, 0, 255]));

    const renderer: RendererAccessPort = {
      renderPng: () => Promise.reject(new Error("unused")),
      renderLayerSurface: () => Promise.resolve({ kind: "content", x: 0, y: 0, width: 1, height: 1, bytes: red, encoding: "png" }),
    };

    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/dot.ora" } });
    let sequence = 0;

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot,
      layerIds: ["dot"],
      format: "ora",
      dependencies: { files: bridge, renderer },
      startJob: () => {
        sequence += 1;

        return ExportJobTracker.start(sequence, undefined, undefined, () => true);
      },
      encoder: new OraEncoder(),
    });

    const stored = bridge.readBinaryFile("/tmp/dot.ora") ?? new Uint8Array();

    expect(result.status).toBe("exported");
    expect([...stored.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const archive = OraArchiveValidator.parse(stored);
    OraArchiveValidator.assertMimetype(archive.entries, (name) => archive.fileBytes(name));

    const merged = OraPngDecoder.decode(archive.fileBytes("mergedimage.png"));
    expect([...merged.bytes]).toEqual([255, 0, 0, 255]);
  });
});

describe("ORA archive validator", () => {
  it("rejects unsafe, duplicated and misplaced entries", () => {
    const entry = (name: string) => ({ name, method: 0, compressedSize: 1, uncompressedSize: 1, localHeaderOffset: 0 });

    expect(() => OraArchiveValidator.assertSafeEntryNames([entry("data/../evil.png")])).toThrow("safe relative path");
    expect(() => OraArchiveValidator.assertSafeEntryNames([entry("/abs.png")])).toThrow("safe relative path");
    expect(() => OraArchiveValidator.assertSafeEntryNames([entry("a.png"), entry("a.png")])).toThrow("duplicated");
    expect(() => OraArchiveValidator.assertSafeEntryNames([entry("stack.xml"), entry("mimetype")])).not.toThrow();
  });

  it("rejects archives whose mimetype is compressed, moved or altered", async () => {
    const bytes = await encodeFixture(nestedFixture());
    const parsed = OraArchiveValidator.parse(bytes);

    expect(() => OraArchiveValidator.assertMimetype([...parsed.entries.slice(1), parsed.entries[0]!], (name) => parsed.fileBytes(name))).toThrow("first ZIP entry");
    expect(() => OraArchiveValidator.parseStackXml("<image></image> trailing")).toThrow("trailing content");
    expect(() => OraArchiveValidator.parseStackXml("<stack><layer></stack>")).toThrow("mismatched close");
  });
});
