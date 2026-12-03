import { describe, expect, it } from "vitest";

import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";

import { fixtureManifest } from "@test/TransactionFixtures";

function colorParam(id: string): ParameterDef
{
  return {
    id,
    name: id,
    kind: "color",
    default: "#FF0000",
    bindings: [{ kind: "attribute", element: "wall-body", attribute: "fill" }],
  };
}

function manifestWithLayers(layers: NoSvgManifest["layers"]): NoSvgManifest
{
  return { ...fixtureManifest(), layers };
}

describe("ParameterIdScope", () => {
  it("finds no duplicates in a clean manifest", () => {
    expect(ParameterIdScope.findDuplicates(fixtureManifest())).toEqual([]);
    expect(ParameterIdScope.repair(fixtureManifest()).renames).toEqual([]);
  });

  it("reports every repeated claim with its first owner", () => {
    const manifest = manifestWithLayers({
      coat: { name: "Coat", params: [colorParam("coat-color")] },
      "coat-2": { name: "Coat copy", params: [colorParam("coat-color"), colorParam("lining-color")] },
      lining: { name: "Lining", params: [colorParam("lining-color")] },
    });

    const duplicates = ParameterIdScope.findDuplicates(manifest);

    expect(duplicates).toEqual([
      { layerId: "coat-2", index: 0, id: "coat-color", firstLayerId: "coat" },
      { layerId: "lining", index: 0, id: "lining-color", firstLayerId: "coat-2" },
    ]);
  });

  it("repairs duplicates keeping the first occurrence stable", () => {
    const manifest = manifestWithLayers({
      coat: { name: "Coat", params: [colorParam("coat-color")] },
      "coat-2": { name: "Coat copy", params: [colorParam("coat-color")] },
    });

    const { manifest: repaired, renames } = ParameterIdScope.repair(manifest);

    expect(renames).toHaveLength(1);
    expect(renames[0]).toMatchObject({ layerId: "coat-2", from: "coat-color" });
    expect(repaired.layers["coat"]?.params?.[0]?.id).toBe("coat-color");

    const repairedId = repaired.layers["coat-2"]?.params?.[0]?.id ?? "";

    expect(repairedId).not.toBe("coat-color");
    expect(repairedId).toMatch(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/);
    expect(ParameterIdScope.findDuplicates(repaired)).toEqual([]);
    expect(Object.keys(repaired.layers)).toEqual(Object.keys(manifest.layers));
  });

  it("derives deterministic, bounded, collision-free ids", () => {
    const taken = new Set(["coat-color", "coat-color.coat-2"]);

    expect(ParameterIdScope.uniqueId("coat-color", "coat-2", taken)).toBe("coat-color.coat-2.2");
    expect(ParameterIdScope.uniqueId("coat-color", "coat-2", new Set())).toBe("coat-color.coat-2");

    const long = ParameterIdScope.uniqueId("a".repeat(64), "b".repeat(64), new Set());

    expect(long.length).toBeLessThanOrEqual(64);
    expect(long).toMatch(/^[A-Za-z0-9][A-Za-z0-9._-]*$/);
  });
});
