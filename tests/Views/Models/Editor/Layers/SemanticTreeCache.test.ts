import { describe, expect, it } from "vitest";

import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { SemanticTreeCache } from "@/Views/Models/Editor/Layers/SemanticTreeCache";
import { fixtureManifest } from "@test/TransactionFixtures";

function newEngine(): TransactionEngine
{
  const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><g data-nosvg-id="base" id="base"></g></svg>`;

  return new TransactionEngine({ manifest: { ...fixtureManifest(), layers: { base: { name: "Base" } } }, artwork, preview: null, references: {} });
}

describe("SemanticTreeCache", () => {
  it("re-projects a frame only after its document changed", () => {
    const cache = new SemanticTreeCache();
    const edited = newEngine();
    const untouched = newEngine();
    const untouchedTree = cache.project(untouched);
    const editedTree = cache.project(edited);

    new LayerService(edited).createLayer({ name: "Sun" });

    expect(cache.project(untouched)).toBe(untouchedTree);
    expect(cache.project(edited)).not.toBe(editedTree);
    expect(cache.project(edited).byId.size).toBe(editedTree.byId.size + 1);
  });
});
