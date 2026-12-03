// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { FrameSvgImportPlanner } from "@/Application/Documents/Import/FrameSvgImportPlanner";
import { RasterLayerSvgBuilder } from "@/Application/Documents/Import/RasterLayerSvgBuilder";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { FrameSvgImportService } from "@/Application/Projects/ProjectFiles/Models/FrameSvgImportService";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";

const PNG_BYTES = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);

describe("RasterLayerSvgBuilder", () => {
  it("wraps the bitmap at its pixel size as an embedded data URI", () => {
    const svg = RasterLayerSvgBuilder.build({ bytes: PNG_BYTES, mediaType: "image/png", width: 640, height: 480 });

    expect(svg).toContain('viewBox="0 0 640 480"');
    expect(svg).toMatch(/<image href="data:image\/png;base64,[A-Za-z0-9+/=]+" x="0" y="0" width="640" height="480"\/>/);
  });

  it("survives the sanitizer and lands in the frame as one fitted, undoable picture layer", async () => {
    const { service, frameId } = openProjectWithFrame({});
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const content = RasterLayerSvgBuilder.build({ bytes: PNG_BYTES, mediaType: "image/png", width: 1600, height: 1200 });
    const plan = await FrameSvgImportPlanner.plan(SvgIngestServiceFactory.create(new MockNativeBridge()), { content, name: "photo.png" });
    const outcome = FrameSvgImportService.importInto(coordinator, { frameId, plan, anchor: null, bridgeCommit: true });
    const engine = coordinator.adapterFor(frameId).engine;

    expect(plan.rasterOnly).toBe(true);
    expect(engine.artwork).toMatch(/<image href="data:image\/png;base64,/);
    expect(engine.artwork).toContain("scale(0.5)");
    expect(new LayerService(engine).project().byId.has(outcome.layerId)).toBe(true);

    coordinator.undo();
    expect(coordinator.adapterFor(frameId).engine.artwork).not.toContain("data:image/png");
  });

  it("stacks the picture directly above a chosen layer instead of frontmost", async () => {
    const { service, frameId } = openProjectWithFrame({});
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());
    const plan = async (name: string) => FrameSvgImportPlanner.plan(ingest, { content: RasterLayerSvgBuilder.build({ bytes: PNG_BYTES, mediaType: "image/png", width: 10, height: 10 }), name });
    const bottom = FrameSvgImportService.importInto(coordinator, { frameId, plan: await plan("bottom.png"), anchor: null, bridgeCommit: true });
    const top = FrameSvgImportService.importInto(coordinator, { frameId, plan: await plan("top.png"), anchor: null, bridgeCommit: true });
    const middle = FrameSvgImportService.importInto(coordinator, { frameId, plan: await plan("middle.png"), anchor: null, bridgeCommit: true, aboveLayerId: bottom.layerId });
    const tree = new LayerService(coordinator.adapterFor(frameId).engine).project();
    const order = (tree.byId.get(BASE_LAYER_ID)?.children ?? []).map((node) => node.id);

    expect(order.indexOf(middle.layerId)).toBe(order.indexOf(bottom.layerId) + 1);
    expect(order.indexOf(top.layerId)).toBeGreaterThan(order.indexOf(middle.layerId));
  });
});
