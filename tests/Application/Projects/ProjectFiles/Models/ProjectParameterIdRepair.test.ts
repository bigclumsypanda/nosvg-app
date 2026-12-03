import { describe, expect, it } from "vitest";

import { ProjectParameterIdRepair } from "@/Application/Projects/ProjectFiles/Models/ProjectParameterIdRepair";
import type { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

import { fixtureManifest } from "@test/TransactionFixtures";

type StubSubmit = {
  readonly frameId: string;
  readonly source: string;
  readonly baseRevision: number;
  readonly operations: readonly DocumentOperation[];
};

function stubCoordinator(manifests: Record<string, NoSvgManifest>): {
  readonly coordinator: ProjectTransactionCoordinator;
  readonly submitted: StubSubmit[];
  readonly bridged: string[];
}
{
  const submitted: StubSubmit[] = [];
  const bridged: string[] = [];

  const engines = new Map(
    Object.entries(manifests).map(([frameId, manifest]) => [
      frameId,
      {
        revision: 7,
        treeState: () => ({ manifest }),
        submit: (input: { readonly source: string; readonly baseRevision: number; readonly operations: readonly DocumentOperation[] }): void => {
          submitted.push({ frameId, source: input.source, baseRevision: input.baseRevision, operations: input.operations });
        },
      },
    ]),
  );

  const coordinator = {
    state: { frames: Object.keys(manifests).map((id) => ({ id })) },
    adapterFor: (frameId: string) => ({ engine: engines.get(frameId) }),
    noteFrameCommit: (frameId: string) => {
      bridged.push(frameId);
    },
  };

  return { coordinator: coordinator as unknown as ProjectTransactionCoordinator, submitted, bridged };
}

describe("ProjectParameterIdRepair", () => {
  it("leaves a clean project untouched", () => {
    const { coordinator, submitted, bridged } = stubCoordinator({ frameA: fixtureManifest() });
    const renames = ProjectParameterIdRepair.repair(coordinator);

    expect(renames).toEqual([]);
    expect(submitted).toEqual([]);
    expect(bridged).toEqual([]);
  });

  it("repairs one frame with one undoable system commit and bridges it", () => {
    const coat = {
      id: "coat-color",
      name: "Coat",
      kind: "color",
      default: "#111111",
      bindings: [{ kind: "attribute", element: "coat-body", attribute: "fill" }],
    } as const;

    const manifest: NoSvgManifest = {
      ...fixtureManifest(),
      layers: {
        coat: { name: "Coat", params: [{ ...coat }] },
        "coat-2": { name: "Coat copy", params: [{ ...coat }] },
      },
    };

    const { coordinator, submitted, bridged } = stubCoordinator({ frameA: manifest });
    const renames = ProjectParameterIdRepair.repair(coordinator);

    expect(renames).toHaveLength(1);
    expect(renames[0]).toMatchObject({ frameId: "frameA", layerId: "coat-2", from: "coat-color" });
    expect(bridged).toEqual(["frameA"]);
    expect(submitted).toHaveLength(1);
    expect(submitted[0]?.source).toBe("system");
    expect(submitted[0]?.baseRevision).toBe(7);

    const operations = submitted[0]?.operations ?? [];

    expect(operations).toHaveLength(1);

    const repaired = operations[0];

    expect(repaired?.type).toBe("set_parameter_definitions");

    if (repaired?.type === "set_parameter_definitions") {
      expect(repaired.layerId).toBe("coat-2");

      const ids = repaired.parameters.map((parameter) => parameter.id);

      expect(ids).toHaveLength(1);
      expect(ids[0]).not.toBe("coat-color");
    }
  });
});
