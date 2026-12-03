// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { FrameSvgImportPlanner } from "@/Application/Documents/Import/FrameSvgImportPlanner";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { SvgImportError } from "@/Application/Documents/Workflow/SvgImportError";
import { FrameSvgImportService } from "@/Application/Projects/ProjectFiles/Models/FrameSvgImportService";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1200" fill="#123456">
  <defs><linearGradient id="paint"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
  <g id="mark"><title>Mark</title><rect width="100" height="100" fill="url(#paint)"/></g>
  <g><circle cx="10" cy="10" r="5"/></g>
</svg>`;

async function planLogo(name = "logo.svg")
{
  return FrameSvgImportPlanner.plan(SvgIngestServiceFactory.create(new MockNativeBridge()), { content: LOGO, name });
}

describe("FrameSvgImportService", () => {
  it("adds the artwork as one named, fitted layer with named child groups in a single undo step", async () => {
    const { service, frameId } = openProjectWithFrame({});
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const revision = coordinator.revision;
    const outcome = FrameSvgImportService.importInto(coordinator, { frameId, plan: await planLogo(), anchor: null, bridgeCommit: true });
    const engine = coordinator.adapterFor(frameId).engine;
    const tree = new LayerService(engine).project();

    expect(coordinator.revision).toBe(revision + 1);
    expect(outcome.layerId).toBe("imported-svg-logo");
    expect(tree.byId.get(outcome.layerId)?.summary.name).toBe("logo");
    expect(tree.byId.get("imported-mark")?.summary.name).toBe("Mark");
    expect(tree.byId.get("imported-mark")?.parentId).toBe(outcome.layerId);
    expect(engine.artwork).toContain('fill="#123456"');
    expect(engine.artwork).toContain("scale(0.5)");

    coordinator.undo();

    expect(new LayerService(coordinator.adapterFor(frameId).engine).project().byId.has(outcome.layerId)).toBe(false);
  });

  it("renames colliding layers when the same file is imported twice", async () => {
    const { service, frameId } = openProjectWithFrame({});
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const plan = await planLogo();
    FrameSvgImportService.importInto(coordinator, { frameId, plan, anchor: null, bridgeCommit: true });
    const second = FrameSvgImportService.importInto(coordinator, { frameId, plan, anchor: { x: 10, y: 10 }, bridgeCommit: true });
    const artwork = coordinator.adapterFor(frameId).engine.artwork;

    expect(second.layerId).toBe("imported-svg-logo-2");
    expect(artwork).toContain('data-nosvg-id="imported-mark-2"');
    expect(artwork).toContain("url(#paint-2)");
  });

  it("rejects documents the sanitizer refuses", async () => {
    const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());

    await expect(FrameSvgImportPlanner.plan(ingest, { content: '<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="twin"/><g data-nosvg-id="twin"/></svg>', name: "bad.svg" })).rejects
      .toBeInstanceOf(SvgImportError);
  });

  it("rebinds xlink:href and flags raster-only files", async () => {
    const { service, frameId } = openProjectWithFrame({});
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const scan =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><defs><clipPath id="c"><path d="M0 0H10V10H0Z"/></clipPath></defs><g clip-path="url(#c)"><image width="10" height="10" xlink:href="data:image/png;base64,${
        "A".repeat(8000)
      }"/></g></svg>`;

    const plan = await FrameSvgImportPlanner.plan(SvgIngestServiceFactory.create(new MockNativeBridge()), { content: scan, name: "scan.svg" });
    const outcome = FrameSvgImportService.importInto(coordinator, { frameId, plan, anchor: null, bridgeCommit: true });
    const artwork = coordinator.adapterFor(frameId).engine.artwork;

    expect(outcome.rasterOnly).toBe(true);
    expect(artwork).toContain(' href="data:image/png;base64,');
    expect(artwork).not.toContain("xlink:href");
    expect((await planLogo()).rasterOnly).toBe(false);
  });
});
