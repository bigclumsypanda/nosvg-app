// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";

import { RASTER_EXPORT_LIMITS } from "@/Application/Documents/Config/RasterExportLimits";
import { ExportCancellationError } from "@/Application/Documents/Export/ExportCancellationError";
import { RasterExportValidationError } from "@/Application/Documents/Export/RasterExportValidationError";
import { SvgExportCleaner } from "@/Application/Documents/Export/SvgExportCleaner";
import { SvgExportError } from "@/Application/Documents/Export/SvgExportError";
import { SvgExportServiceFactory } from "@/Application/Documents/Export/SvgExportServiceFactory";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const SNAPSHOT: DocumentSnapshot = {
  id: "123e4567-e89b-12d3-a456-426614174000" as DocumentSnapshot["id"],
  revision: 7,
  manifest: MockDocumentStore.createManifest({ document: { name: "House" } }),
  artwork: MOCK_ARTWORK,
  preview: null,
  references: {},
};

const SELECTED_ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
  <defs><linearGradient id="door-paint"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs>
  <g transform="translate(10 5)" opacity="0.8">
    <g data-nosvg-id="door" id="door" transform="scale(2)" style="stroke:#123;stroke-width:2">
      <rect id="door-body" x="10" y="10" width="20" height="30" fill="url(#door-paint)"/>
    </g>
    <g data-nosvg-id="window" id="window"><rect x="90" y="10" width="20" height="20"/></g>
  </g>
</svg>`;

const SELECTED_SNAPSHOT: DocumentSnapshot = {
  id: "123e4567-e89b-12d3-a456-426614174000" as DocumentSnapshot["id"],
  revision: 13,
  manifest: MockDocumentStore.createManifest({
    document: { name: "House" },
    layers: {
      door: { name: "Front / Door" },
      window: { name: "Window" },
    },
  }),
  artwork: SELECTED_ARTWORK,
  preview: null,
  references: {},
};

describe("clean SVG export", () => {
  it("removes private details and keeps only the referenced definition closure", () => {
    const result = SvgExportCleaner.clean(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 30 40" width="60" height="80" preserveAspectRatio="xMinYMin meet" data-nosvg-id="root">
      <!-- editor note -->
      <metadata>{"locked":true}</metadata>
      <defs>
        <linearGradient id="unused"><stop offset="0"/></linearGradient>
        <linearGradient id="base"><stop offset="0"/></linearGradient>
        <linearGradient id="used" href="#base"><stop offset="1"/></linearGradient>
      </defs>
      <g id="house" data-nosvg-id="layer-1"><rect width="30" height="40" fill="url(#used)"/></g>
    </svg>`);

    expect(result.svg).not.toContain("data-nosvg-");
    expect(result.svg).not.toContain("metadata");
    expect(result.svg).not.toContain("editor note");
    expect(result.svg).toContain('id="house"');
    expect(result.svg).toContain('id="used"');
    expect(result.svg).toContain('id="base"');
    expect(result.svg).not.toContain('id="unused"');
    expect(result.viewBox).toBe("10 20 30 40");
    expect(result.width).toBe("60");
    expect(result.height).toBe("80");
    expect(result.preserveAspectRatio).toBe("xMinYMin meet");
  });

  it("rejects output with dangling internal references", () => {
    expect(() => SvgExportCleaner.clean(`<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" fill="url(#missing)"/></svg>`)).toThrow("dangling internal reference");
  });

  it("removes an empty defs container when no resource is referenced", () => {
    const result = SvgExportCleaner.clean(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>\n  <linearGradient id="unused"><stop offset="0"/></linearGradient>\n</defs><rect width="1" height="1"/></svg>`,
    );

    expect(result.svg).not.toContain("<defs");
    expect(result.svg).not.toContain("unused");
  });
});

describe("SVG export service", () => {
  it("validates the captured revision before writing a standalone SVG", async () => {
    const bridge = new MockNativeBridge({ nextSvgSavePick: { path: "/tmp/house.svg" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportSvg({
      snapshot: SNAPSHOT,
      suggestedName: "House.svg",
      suggestedDirectory: "/tmp",
    });

    expect(result).toMatchObject({
      status: "exported",
      path: "/tmp/house.svg",
      revision: 7,
      canvas: { viewBox: "0 0 100 100" },
      dimensions: { width: 1, height: 1 },
    });

    expect(bridge.readFile("/tmp/house.svg")).not.toContain("data-nosvg-");

    expect(bridge.calls).toEqual([
      "compatGate",
      "renderPng",
      "renderPng",
      "pickSaveSvg",
      "saveSvgDocument",
    ]);
  });

  it("does not write or mutate anything when the SVG dialog is cancelled", async () => {
    const bridge = new MockNativeBridge({ nextSvgSavePick: null });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportSvg({ snapshot: SNAPSHOT });

    expect(result.status).toBe("cancelled");
    expect(result.path).toBeNull();
    expect(bridge.calls).not.toContain("saveSvgDocument");
  });

  it("fails before opening the save dialog when the clean render differs", async () => {
    const bridge = new MockNativeBridge();

    const renderResult = (byte: number): RenderPngResult => ({
      bytes: new Uint8Array([byte]),
      width: 1,
      height: 1,
      revision: 7,
    });

    const renderer: RendererAccessPort = {
      renderPng: vi
        .fn()
        .mockResolvedValueOnce(renderResult(1))
        .mockResolvedValueOnce(renderResult(2)),
    };

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer,
    });

    await expect(service.exportSvg({ snapshot: SNAPSHOT })).rejects.toBeInstanceOf(SvgExportError);
    expect(bridge.calls).toEqual(["compatGate"]);
  });

  it("exports a captured selection as a fitted clean SVG", async () => {
    const bridge = new MockNativeBridge({ nextSvgSavePick: { path: "/tmp/Front-Door.svg" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "svg",
      padding: 2,
    });

    expect(result).toMatchObject({
      status: "exported",
      format: "svg",
      path: "/tmp/Front-Door.svg",
      revision: 13,
      viewBox: { minX: 28, minY: 23, width: 44, height: 64 },
    });

    expect(bridge.readFile("/tmp/Front-Door.svg")).toContain('id="door-paint"');
    expect(bridge.readFile("/tmp/Front-Door.svg")).not.toContain("data-nosvg-");
    expect(bridge.readFile("/tmp/Front-Door.svg")).not.toContain('id="window"');
    expect(bridge.calls).toEqual(["pickSaveSvg", "renderPng", "saveSvgDocument"]);
  });

  it("renders selected PNG through the canonical renderer and preserves the captured revision", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/Front-Door.png" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "png",
      scale: 2,
    });

    expect(result).toMatchObject({
      status: "exported",
      format: "png",
      path: "/tmp/Front-Door.png",
      revision: 13,
    });

    expect(bridge.readBinaryFile("/tmp/Front-Door.png")).toEqual(new Uint8Array([137, 80, 78, 71]));
    expect(bridge.calls).toEqual(["pickSavePng", "renderPng", "savePngDocument"]);
  });

  it("does not render or write after selected export cancellation", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: null });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "png",
    });

    expect(result.status).toBe("cancelled");
    expect(bridge.calls).toEqual(["pickSavePng"]);
  });

  it("exports the complete captured document with shared raster settings", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/house.png" } });
    const renderPng = vi.spyOn(bridge, "renderPng");

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const result = await service.exportPng({
      snapshot: SNAPSHOT,
      settings: {
        scalePreset: "1x",
        padding: 5,
        background: { kind: "solid", color: "#fff" },
      },
    });

    expect(result).toMatchObject({
      status: "exported",
      path: "/tmp/house.png",
      revision: 7,
      dimensions: { width: 110, height: 110 },
    });

    expect(renderPng).toHaveBeenCalledWith(expect.objectContaining({
      width: 110,
      height: 110,
      bounds: { x: -5, y: -5, width: 110, height: 110 },
      background: { kind: "solid", color: "#fff" },
      purpose: "export",
    }));

    expect(bridge.readBinaryFile("/tmp/house.png")).toEqual(new Uint8Array([137, 80, 78, 71]));
  });

  it("rejects unsafe complete-document PNG dimensions before opening the save dialog", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/house.png" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    await expect(service.exportPng({
      snapshot: SNAPSHOT,
      settings: { width: RASTER_EXPORT_LIMITS.maxDimension + 1, height: 100 },
    })).rejects.toBeInstanceOf(RasterExportValidationError);

    expect(bridge.calls).toEqual(["compatGate"]);
  });

  it("does not start an export from an already-aborted captured request", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/house.png" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const controller = new AbortController();
    controller.abort();

    await expect(service.exportPng({ snapshot: SNAPSHOT, signal: controller.signal })).rejects.toEqual(expect.objectContaining({ code: "cancelled" }));

    await expect(service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "png",
      signal: controller.signal,
    })).rejects.toBeInstanceOf(ExportCancellationError);

    expect(bridge.calls).toEqual([]);
  });

  it("refuses a stale captured revision before writing any PNG output", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/stale.png" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    await expect(service.exportPng({ snapshot: SNAPSHOT, isCurrent: () => false })).rejects.toEqual(expect.objectContaining({ code: "stale" }));

    await expect(service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "png",
      isCurrent: () => false,
    })).rejects.toEqual(expect.objectContaining({ code: "stale" }));

    expect(bridge.calls).not.toContain("savePngDocument");
    expect(bridge.readBinaryFile("/tmp/stale.png")).toBeUndefined();
  });

  it("exports transparent PNG by default without mutating the captured SVG", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/house.png" } });
    const renderPng = vi.spyOn(bridge, "renderPng");

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const artworkBefore = SNAPSHOT.artwork;

    const result = await service.exportPng({ snapshot: SNAPSHOT });

    expect(result.status).toBe("exported");
    expect(renderPng).toHaveBeenCalledWith(expect.objectContaining({ background: { kind: "transparent" } }));
    expect(SNAPSHOT.artwork).toBe(artworkBefore);
    const renderedSvg = renderPng.mock.calls[0]?.[0]?.svg as string;
    expect(typeof renderedSvg).toBe("string");
    expect(renderedSvg.length).toBeGreaterThan(0);
  });

  it("composites an explicit solid background on selection export without mutating SVG", async () => {
    const bridge = new MockNativeBridge({ nextPngSavePick: { path: "/tmp/Front-Door.png" } });
    const renderPng = vi.spyOn(bridge, "renderPng");

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    const artworkBefore = SELECTED_SNAPSHOT.artwork;

    const result = await service.exportSelection({
      snapshot: SELECTED_SNAPSHOT,
      layerIds: ["door"],
      format: "png",
      settings: { background: { kind: "solid", color: "#123456" } },
    });

    expect(result).toMatchObject({ status: "exported", format: "png" });
    expect(renderPng).toHaveBeenCalledWith(expect.objectContaining({ background: { kind: "solid", color: "#123456" } }));
    expect(SELECTED_SNAPSHOT.artwork).toBe(artworkBefore);
    const renderedSvg = renderPng.mock.calls[0]?.[0]?.svg as string;
    expect(renderedSvg).not.toContain("#123456");
  });
});
