// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { SvgImportServiceFactory } from "@/Application/Documents/Import/SvgImportServiceFactory";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

function createImporter(renderer: MockNativeBridge = new MockNativeBridge())
{
  return {
    bridge: renderer,
    service: SvgImportServiceFactory.create({
      ingest: SvgIngestServiceFactory.create(renderer),
      renderer,
    }),
  };
}

describe("plain SVG import", () => {
  it("preserves authored ids while converting meaningful groups into managed layers", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "house.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 320 180" width="640" height="360">
        <defs><linearGradient id="paint"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
        <g id="house"><title>House</title><desc>The main house.</desc><rect id="wall" width="320" height="180" fill="url(#paint)"/></g>
        <g><circle id="window" cx="80" cy="80" r="20"/></g>
      </svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.manifest.document.name).toBe("house");

    expect(result.manifest.canvas).toMatchObject({
      viewBox: { minX: 10, minY: 20, width: 320, height: 180 },
      width: 640,
      height: 360,
    });

    expect(Object.keys(result.manifest.layers)).toHaveLength(2);
    expect(result.manifest.layers["imported-house"]?.name).toBe("House");
    expect(result.manifest.layers["imported-house"]?.description).toBe("The main house.");
    expect(result.artwork).toContain('id="house"');
    expect(result.artwork).toContain('id="wall"');
    expect(result.artwork).toContain('data-nosvg-id="imported-house"');
    expect(result.artwork).toContain('data-nosvg-id="imported-group-2"');
    expect(result.preview).not.toBeNull();
  });

  it("does not append Base to an already-managed import", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "managed.svg",
      content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="artwork" id="artwork"><rect id="shape" width="10" height="10"/></g></svg>',
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(Object.keys(result.manifest.layers)).toEqual(["artwork"]);
    expect(result.artwork).toContain('data-nosvg-id="artwork"');
    expect(result.artwork).not.toContain('data-nosvg-id="base"');
    expect(result.summary.materialChanges).toBe(false);
  });

  it("uses one coarse managed group for flattened primitive-heavy artwork", async () => {
    const { service } = createImporter();
    const paths = Array.from({ length: 400 }, (_, index) => `<path id="path-${index}" d="M0 0"/>`).join("");

    const result = await service.importSvg({
      name: "flattened.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${paths}</svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(Object.keys(result.manifest.layers)).toEqual(["imported-artwork"]);
    expect(result.summary.coarseGrouping).toBe(true);
    expect(result.artwork.match(/data-nosvg-id=/g)).toHaveLength(1);
    expect(result.artwork).toContain('id="path-399"');
  });

  it("infers a canvas from width and height when viewBox is absent", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "poster.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" width="480mm" height="240mm"><rect width="480" height="240"/></svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.manifest.canvas).toMatchObject({
      viewBox: { minX: 0, minY: 0, width: 480, height: 240 },
      width: 480,
      height: 240,
      units: "mm",
    });
  });

  it("does not collide with ordinary SVG ids when generating managed ids", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "collision.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg"><g id="shape"><rect id="imported-shape" width="10" height="10"/></g></svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.artwork).toContain('id="shape"');
    expect(result.artwork).toContain('id="imported-shape"');
    expect(result.artwork).toContain('data-nosvg-id="imported-shape-2"');
  });

  it("normalizes an invalid root viewBox instead of leaving an unrasterizable canvas", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "invalid-canvas.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="not a viewBox" width="80" height="40"><rect width="80" height="40"/></svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.manifest.canvas.viewBox).toEqual({ minX: 0, minY: 0, width: 80, height: 40 });
    expect(result.artwork).not.toContain('viewBox="not a viewBox"');
    expect(result.summary.warnings).toContain("root viewBox was invalid; canvas bounds were inferred from width and height");
  });

  it("reports invalid canvas lengths and preserves valid aspect-ratio whitespace", async () => {
    const { service } = createImporter();

    const result = await service.importSvg({
      name: "canvas.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" width="80vw" height="40" preserveAspectRatio="  xMidYMid   meet  "><rect width="80" height="40"/></svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.manifest.canvas.preserveAspectRatio).toBe("xMidYMid meet");
    expect(result.summary.warnings).toContain("root width was invalid or used an unsupported unit; canvas bounds were inferred");
    expect(result.summary.warnings).not.toContain("invalid preserveAspectRatio was replaced with xMidYMid meet");
  });

  it("keeps renderer warnings when preview rendering fails", async () => {
    const renderer = {
      renderPng: () =>
        Promise.reject(
          new RenderError("parse_incompatible", "unsupported filter", [
            { code: "font_missing", message: "font was substituted" },
          ]),
        ),
    };

    const service = SvgImportServiceFactory.create({
      ingest: SvgIngestServiceFactory.create(new MockNativeBridge()),
      renderer,
    });

    const result = await service.importSvg({
      name: "preview.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`,
    });

    expect(result.status).toBe("ready");

    if (result.status !== "ready") {
      return;
    }

    expect(result.preview).toBeNull();

    expect(result.summary.warnings).toEqual([
      "font was substituted",
      "import preview could not be rendered: unsupported filter",
    ]);
  });

  it("rejects fatal sanitized input without invoking the preview renderer", async () => {
    const bridge = new MockNativeBridge();
    const { service } = createImporter(bridge);

    const result = await service.importSvg({
      name: "invalid.svg",
      content: `<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="duplicate"/><g data-nosvg-id="duplicate"/></svg>`,
    });

    expect(result.status).toBe("rejected");

    if (result.status !== "rejected") {
      return;
    }

    expect(result.errors.length).toBeGreaterThan(0);
    expect(bridge.calls).not.toContain("renderPng");
  });
});
