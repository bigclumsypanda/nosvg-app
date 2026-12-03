import { describe, expect, it } from "vitest";

import { ExportCancellationError } from "@/Application/Documents/Export/ExportCancellationError";
import { ExportJobTracker } from "@/Application/Documents/Export/ExportJobTracker";
import { LayeredAssetExporter } from "@/Application/Documents/Export/Layered/LayeredAssetExporter";
import { SvgExportServiceFactory } from "@/Application/Documents/Export/SvgExportServiceFactory";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="door" id="door"><rect id="door-rect" x="10" y="10" width="20" height="30"/></g>
  <g data-nosvg-id="window" id="window"><rect id="window-rect" x="60" y="10" width="20" height="20"/></g>
</svg>`;

function snapshot(): DocumentSnapshot
{
  return {
    id: "123e4567-e89b-12d3-a456-426614174000" as DocumentSnapshot["id"],
    revision: 5,
    manifest: MockDocumentStore.createManifest({
      document: { name: "House" },
      layers: { door: { name: "Door" }, window: { name: "Window" } },
    }),
    artwork: ARTWORK,
    preview: null,
    references: {},
  };
}

const PSD_ENCODER: LayeredExportEncoder = {
  format: "psd",
  encode: () => Promise.resolve(new Uint8Array([0x38, 0x42, 0x50, 0x53, 0x00, 0x01])),
};

const ORA_ENCODER: LayeredExportEncoder = {
  format: "ora",
  encode: () => Promise.resolve(new Uint8Array([0x50, 0x4B, 0x03, 0x04])),
};

function startJob()
{
  let sequence = 0;

  return () => {
    sequence += 1;

    return ExportJobTracker.start(sequence, undefined, undefined, () => true);
  };
}

describe("layered asset exporter", () => {
  it("plans, renders surfaces and saves through the constrained boundary, reporting each stage", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/house.psd" } });
    const stages: string[] = [];

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door", "window"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: PSD_ENCODER,
      onProgress: (progress) => stages.push(progress.fraction === undefined ? progress.stage : `${progress.stage} ${progress.fraction}`),
    });

    expect(stages).toEqual(["preparing", "choosing-file", "rendering 0", "rendering 0.5", "rendering 1", "encoding", "saving"]);

    expect(result).toMatchObject({
      status: "exported",
      format: "psd",
      path: "/tmp/house.psd",
      revision: 5,
      layerIds: ["door", "window"],
    });

    expect(result.dimensions).toEqual({ width: 70, height: 30 });
    expect(bridge.calls).toEqual(["pickSaveLayeredAsset", "renderLayerSurface", "renderLayerSurface", "saveLayeredAsset"]);
    expect(bridge.readBinaryFile("/tmp/house.psd")).toEqual(new Uint8Array([0x38, 0x42, 0x50, 0x53, 0x00, 0x01]));
  });

  it("renders ORA surfaces as PNG and keeps hierarchy inputs identical", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/house.ora" } });

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "ora",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: ORA_ENCODER,
    });

    expect(result.status).toBe("exported");
    expect(bridge.calls).toContain("renderLayerSurface");
    expect(bridge.readBinaryFile("/tmp/house.ora")).toEqual(new Uint8Array([0x50, 0x4B, 0x03, 0x04]));
  });

  it("returns cancelled without rendering when the dialog is dismissed", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: null });

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: PSD_ENCODER,
    });

    expect(result.status).toBe("cancelled");
    expect(result.path).toBeNull();
    expect(bridge.calls).toEqual(["pickSaveLayeredAsset"]);
  });

  it("refuses a stale revision before any file write", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/stale.psd" } });

    await expect(LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "psd",
      isCurrent: () => false,
      dependencies: { files: bridge, renderer: bridge },
      startJob: (() => {
        let sequence = 0;

        return () => {
          sequence += 1;

          return ExportJobTracker.start(sequence, undefined, () => false, () => true);
        };
      })(),
      encoder: PSD_ENCODER,
    })).rejects.toBeInstanceOf(ExportCancellationError);

    expect(bridge.calls).not.toContain("saveLayeredAsset");
    expect(bridge.readBinaryFile("/tmp/stale.psd")).toBeUndefined();
  });

  it("rejects encoder bytes with the wrong signature at the native boundary", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/bad.psd" } });

    const badEncoder: LayeredExportEncoder = {
      format: "psd",
      encode: () => Promise.resolve(new Uint8Array([137, 80, 78, 71])),
    };

    await expect(LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: badEncoder,
    })).rejects.toThrow("invalid signature");

    expect(bridge.readBinaryFile("/tmp/bad.psd")).toBeUndefined();
  });

  it("rejects a mismatched file extension at the native boundary", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/house.ora" } });

    await expect(LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: PSD_ENCODER,
    })).rejects.toThrow(".psd");
  });

  it("throws a structured error when no encoder is registered yet", async () => {
    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/house.psd" } });

    const service = SvgExportServiceFactory.create({
      files: bridge,
      ingest: SvgIngestServiceFactory.create(bridge),
      renderer: bridge,
    });

    await expect(service.exportSelection({
      snapshot: snapshot(),
      layerIds: ["door"],
      format: "psd",
    })).rejects.toEqual(expect.objectContaining({ name: "SvgExportError", code: "layered-not-ready" }));

    expect(bridge.calls).not.toContain("saveLayeredAsset");
  });

  it("renders the canonical composite only for encoders that want it", async () => {
    const seen: { compositeEmpty?: boolean } = {};

    const compositeEncoder: LayeredExportEncoder = {
      format: "psd",
      wantsComposite: true,
      encode: (input) => {
        seen.compositeEmpty = input.composite?.empty;

        return Promise.resolve(new Uint8Array([0x38, 0x42, 0x50, 0x53, 0x00, 0x01]));
      },
    };

    const bridge = new MockNativeBridge({ nextLayeredSavePick: { path: "/tmp/house.psd" } });

    const result = await LayeredAssetExporter.exportWithEncoder({
      snapshot: snapshot(),
      layerIds: ["door", "window"],
      format: "psd",
      dependencies: { files: bridge, renderer: bridge },
      startJob: startJob(),
      encoder: compositeEncoder,
    });

    expect(result.status).toBe("exported");
    expect(seen.compositeEmpty).toBe(false);
    expect(bridge.calls).toEqual(["pickSaveLayeredAsset", "renderLayerSurface", "renderLayerSurface", "renderLayerSurface", "saveLayeredAsset"]);
  });
});
