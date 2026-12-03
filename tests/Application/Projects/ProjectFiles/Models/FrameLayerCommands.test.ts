import { describe, expect, it } from "vitest";

import { FrameLayerCommands } from "@/Application/Projects/ProjectFiles/Models/FrameLayerCommands";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";

function projectWithBox()
{
  const opened = openProjectWithFrame({});
  const coordinator = opened.service.coordinator();

  if (coordinator === null) {
    throw new Error("expected a coordinator");
  }

  const layers = new LayerService(coordinator.adapterFor(opened.frameId).engine);
  layers.createLayer({ name: "Box", id: "box", subtreeXml: '<g><rect x="10" y="10" width="20" height="20"/></g>' });
  coordinator.noteFrameCommit(opened.frameId, "seed");

  return { ...opened, coordinator, layers };
}

describe("FrameLayerCommands", () => {
  it("moves and scales a layer as one bridged undo step", () => {
    const { coordinator, frameId, layers } = projectWithBox();
    const revision = coordinator.revision;

    const moved = FrameLayerCommands.transform(coordinator, { frameId, layerIds: ["box"], delta: { translation: { x: 5, y: 0 }, scale: { x: 2, y: 2 }, pivot: { x: 10, y: 10 } }, bridgeCommit: true });

    expect(moved).toBe(true);
    expect(coordinator.revision).toBe(revision + 1);
    expect(FrameLayerCommands.selection(coordinator, { frameId, layerIds: ["box"] })?.bounds).toEqual({ x: 15, y: 10, width: 40, height: 40 });

    coordinator.undo();

    expect(layers.project().byId.has("box")).toBe(true);
    expect(FrameLayerCommands.selection(coordinator, { frameId, layerIds: ["box"] })?.bounds).toEqual({ x: 10, y: 10, width: 20, height: 20 });
  });

  it("refuses locked layers without committing", () => {
    const { coordinator, frameId, layers } = projectWithBox();
    layers.setLocked("box", true);
    const revision = coordinator.revision;

    expect(FrameLayerCommands.transform(coordinator, { frameId, layerIds: ["box"], delta: { translation: { x: 1, y: 1 } }, bridgeCommit: true })).toBe(false);
    expect(coordinator.revision).toBe(revision);
  });

  it("leaves bridging to the live session when asked", () => {
    const { coordinator, frameId, layers } = projectWithBox();
    const revision = coordinator.revision;

    FrameLayerCommands.delete(coordinator, { frameId, layerIds: ["box"], bridgeCommit: false });

    expect(layers.project().byId.has("box")).toBe(false);
    expect(coordinator.revision).toBe(revision);
  });
});
