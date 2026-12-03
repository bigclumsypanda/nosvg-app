import { describe, expect, it } from "vitest";

import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { makeEngine } from "@test/TransactionFixtures";

function submit(engine: TransactionEngine, operations: readonly DocumentOperation[]): void
{
  engine.submit({ source: "human", baseRevision: engine.revision, operations });
}

describe("set_layer_sorting", () => {
  it("sets and clears a layer's own sorting fields independently", () => {
    const engine = makeEngine();

    submit(engine, [{ type: "set_layer_sorting", layerId: "door", sortingLayer: "front", sortingOrder: 4 }]);
    expect(engine.manifest.layers["door"]).toMatchObject({ sortingLayer: "front", sortingOrder: 4 });

    submit(engine, [{ type: "set_layer_sorting", layerId: "door", sortingOrder: null }]);
    expect(engine.manifest.layers["door"]?.sortingLayer).toBe("front");
    expect("sortingOrder" in (engine.manifest.layers["door"] ?? {})).toBe(false);

    engine.undo();
    expect(engine.manifest.layers["door"]?.sortingOrder).toBe(4);
  });

  it("rejects malformed ids, out-of-range orders and empty changes", () => {
    const engine = makeEngine();

    expect(() => submit(engine, [{ type: "set_layer_sorting", layerId: "door", sortingLayer: "Front!" }])).toThrow(/not a sorting layer id/);
    expect(() => submit(engine, [{ type: "set_layer_sorting", layerId: "door", sortingOrder: 1.5 }])).toThrow(/integer/);
    expect(() => submit(engine, [{ type: "set_layer_sorting", layerId: "door", sortingOrder: 40000 }])).toThrow(/integer/);
    expect(() => submit(engine, [{ type: "set_layer_sorting", layerId: "door" }])).toThrow(/sortingLayer and\/or sortingOrder/);
  });

  it("ungroup hands the group's own sorting to children that inherited it", () => {
    const engine = makeEngine();

    submit(engine, [
      { type: "set_layer_sorting", layerId: "wall", sortingLayer: "back", sortingOrder: 2 },
      { type: "set_layer_sorting", layerId: "door", sortingLayer: "front" },
    ]);

    submit(engine, [{ type: "ungroup", groupId: "wall" }]);

    expect(engine.manifest.layers["wall-body"]).toMatchObject({ sortingLayer: "back", sortingOrder: 2 });
    expect(engine.manifest.layers["door"]).toMatchObject({ sortingLayer: "front", sortingOrder: 2 });
  });

  it("duplicate_layer copies the source's own sorting onto the copy", () => {
    const engine = makeEngine();

    submit(engine, [{ type: "set_layer_sorting", layerId: "windows", sortingLayer: "front", sortingOrder: 1 }]);
    submit(engine, [{ type: "duplicate_layer", sourceId: "windows", newId: "windows-copy" }]);

    expect(engine.manifest.layers["windows-copy"]).toMatchObject({ sortingLayer: "front", sortingOrder: 1 });
  });
});
