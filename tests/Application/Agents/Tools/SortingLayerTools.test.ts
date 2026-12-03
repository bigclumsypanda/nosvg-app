// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { DocumentMutationToolFactory } from "@/Application/Agents/Tools/DocumentMutationToolFactory";
import { DocumentReadToolFactory } from "@/Application/Agents/Tools/DocumentReadToolFactory";
import { SortingLayerToolFactory } from "@/Application/Agents/Tools/SortingLayerToolFactory";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { makeEngine } from "@test/TransactionFixtures";

const SORTING_LAYERS: readonly SortingLayer[] = [
  { id: "back", name: "Back" },
  { id: "default", name: "Default" },
  { id: "front", name: "Front" },
];

const CONTEXT = { contextKey: "test", isCurrent: () => true };

function call(handler: NoSvgToolHandler | undefined, input: Record<string, unknown>)
{
  if (handler === undefined) {
    throw new Error("missing handler");
  }

  return handler(input, CONTEXT);
}

function mutationHandlers()
{
  const engine = makeEngine();

  return { engine, handlers: DocumentMutationToolFactory.create({ engine, sortingLayers: () => SORTING_LAYERS }) };
}

describe("draw order through the agent tools", () => {
  it("create_layer places the new layer in the named sorting layer (by id or name)", async () => {
    const { engine, handlers } = mutationHandlers();

    const outcome = await call(handlers.create_layer, {
      operationId: "op-1",
      baseRevision: engine.revision,
      name: "Fringe",
      svg: '<rect width="4" height="4"/>',
      sortingLayer: "Front",
      sortingOrder: 3,
    });

    expect(outcome.ok).toBe(true);
    expect(engine.manifest.layers["fringe"]).toMatchObject({ sortingLayer: "front", sortingOrder: 3 });
  });

  it("rejects an unknown sorting layer and names the ones that exist", async () => {
    const { engine, handlers } = mutationHandlers();

    const outcome = await call(handlers.create_layer, { operationId: "op-1", baseRevision: engine.revision, name: "Fringe", sortingLayer: "Sky" });

    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? "" : outcome.error).toMatch(/unknown sorting layer 'Sky'.*back \(Back\)/);
    expect(engine.manifest.layers["fringe"]).toBeUndefined();
  });

  it("set_layer_structure sets and clears draw order in one undoable commit", async () => {
    const { engine, handlers } = mutationHandlers();

    await call(handlers.set_layer_structure, { operationId: "op-1", baseRevision: engine.revision, layerId: "door", sortingLayer: "back", sortingOrder: -2 });
    expect(engine.manifest.layers["door"]).toMatchObject({ sortingLayer: "back", sortingOrder: -2 });

    await call(handlers.set_layer_structure, { operationId: "op-2", baseRevision: engine.revision, layerId: "door", sortingLayer: null });
    expect(engine.manifest.layers["door"]?.sortingLayer).toBeUndefined();
    expect(engine.manifest.layers["door"]?.sortingOrder).toBe(-2);

    engine.undo();
    expect(engine.manifest.layers["door"]?.sortingLayer).toBe("back");
  });

  it("get_layer reports effective sorting and what is inherited", async () => {
    const { engine, handlers } = mutationHandlers();
    await call(handlers.set_layer_structure, { operationId: "op-1", baseRevision: engine.revision, layerId: "wall", sortingLayer: "front" });

    const reads = DocumentReadToolFactory.create({
      source: { snapshot: () => ({ revision: engine.revision, manifest: engine.manifest, artwork: engine.artwork }) },
      renderer: {} as RendererAccessPort,
      sortingLayers: () => SORTING_LAYERS,
    });

    const outcome = await call(reads.get_layer, { layerId: "door", metadataOnly: true });
    const data = outcome.ok ? outcome.data as { readonly metadata: Record<string, unknown> } : { metadata: {} };

    expect(data.metadata["sorting"]).toEqual({ sortingLayer: "front", sortingOrder: 0, inherited: ["sortingLayer", "sortingOrder"] });
  });

  it("set_sorting_layers replaces the project list and reports ids", async () => {
    const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
    const scope = { projectId: "p", packId: coordinator.state.packs[0]?.id ?? "", chatId: "c", mentionedFrameIds: [], projectRevision: 1 };
    const [tool] = SortingLayerToolFactory.create({ scope, coordinator: () => coordinator, packFrameIds: () => new Set() });

    const outcome = await tool?.handle({ operationId: "op", baseRevision: 1, layers: [{ name: "Back" }, { id: "default", name: "Default" }, { name: "Front" }] }, CONTEXT);

    expect(outcome?.ok).toBe(true);
    expect(coordinator.state.sortingLayers.map((layer) => layer.id)).toEqual(["back", "default", "front"]);
    expect(tool?.validate({ operationId: "op", baseRevision: 1, layers: [] }).ok).toBe(false);
  });
});
