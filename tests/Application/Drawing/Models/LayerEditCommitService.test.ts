import { describe, expect, it } from "vitest";

import { LayerEditCommitService } from "@/Application/Drawing/Models/LayerEditCommitService";
import { LayerEditEligibility } from "@/Application/Drawing/Models/LayerEditEligibility";
import { LayerEditStarter } from "@/Application/Drawing/Models/LayerEditStarter";
import { EditPaintOperations } from "@/Domain/Editing/Models/EditPaintOperations";
import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { keyOfId } from "@test/EditingFixtures";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";

const DOOR = '<g><rect id="door-body" width="10" height="20" fill="#aa0000"/><circle id="knob" cx="8" cy="10" r="1" fill="#ffcc00"/></g>';

function openDoor()
{
  const opened = openProjectWithFrame({});
  const coordinator = opened.service.coordinator();

  if (coordinator === null) {
    throw new Error("expected a coordinator");
  }

  const engine = coordinator.adapterFor(opened.frameId).engine;
  const layers = new LayerService(engine);
  layers.createLayer({ name: "Door", id: "door", subtreeXml: DOOR });

  engine.submit({
    source: "ai",
    baseRevision: engine.revision,
    operations: [{
      type: "set_parameter_definitions",
      layerId: "door",
      parameters: [
        { id: "door-color", name: "Door color", kind: "color", default: "#aa0000", bindings: [{ kind: "attribute", element: "door-body", attribute: "fill" }] },
        { id: "knob-color", name: "Knob color", kind: "color", default: "#ffcc00", bindings: [{ kind: "attribute", element: "knob", attribute: "fill" }] },
      ],
    }],
  });

  const start = LayerEditStarter.forLayer(engine, "door");

  if (start === null) {
    throw new Error("expected the door layer");
  }

  return { coordinator, frameId: opened.frameId, engine, layers, session: new LayerEditSession(start) };
}

describe("LayerEditCommitService", () => {
  it("writes a whole editing session as one undoable change and keeps controls in step", () => {
    const { coordinator, frameId, engine, session } = openDoor();
    const revision = engine.revision;
    const artwork = engine.artwork;

    session.apply((root) => EditPaintOperations.set(root, [keyOfId(session, "door-body")], { property: "fill", value: "#00aa00" }));
    session.apply((root) => EditStructure.remove(root, [keyOfId(session, "knob")]));
    const result = LayerEditCommitService.commit(coordinator, { frameId, layerId: "door", root: session.output(), layerName: "", description: "", bridgeCommit: false });

    const params = engine.manifest.layers["door"]?.params ?? [];
    expect(engine.revision).toBe(revision + 1);
    expect(result.removedParameters).toEqual(["Knob color"]);
    expect(params.map((param) => [param.id, param.current])).toEqual([["door-color", "#00aa00"]]);

    engine.undo();
    expect(engine.artwork).toBe(artwork);
  });

  it("creates a fresh sketch layer on its first commit and nothing when it stayed empty", () => {
    const { coordinator, frameId, engine, layers } = openDoor();
    const start = LayerEditStarter.forNewLayer(engine, "Sketch 2");
    const session = new LayerEditSession(start);

    expect(LayerEditCommitService.commit(coordinator, { frameId, layerId: start.layerId, root: session.output(), layerName: "Sketch 2", description: "Hand drawing.", bridgeCommit: false }).layerId)
      .toBeNull();

    session.apply((root) => EditStructure.insert(root, { kind: "element", name: "rect", attrs: [["width", "4"], ["height", "4"]], children: [] }, null));
    LayerEditCommitService.commit(coordinator, { frameId, layerId: start.layerId, root: session.output(), layerName: "Sketch 2", description: "Hand drawing.", bridgeCommit: false });

    const node = layers.project().byId.get(start.layerId);
    expect(node?.name).toBe("Sketch 2");
    expect(node?.tags).toContain("sketch");
  });
});

describe("LayerEditEligibility", () => {
  it("opens leaf layers only", () => {
    const { layers } = openDoor();
    layers.createLayer({ name: "House", id: "house", subtreeXml: "<g/>" });
    layers.createLayer({ name: "Roof", id: "roof", parentId: "house", subtreeXml: "<g/>" });

    expect(LayerEditEligibility.blocker(layers.project(), "door")).toBeNull();
    expect(LayerEditEligibility.blocker(layers.project(), "house")).toBe("has-children");
    expect(LayerEditEligibility.blocker(layers.project(), "base")).toBe("base");
  });
});
