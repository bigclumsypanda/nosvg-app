import { describe, expect, it } from "vitest";

import { TraceImportPlanner } from "@/Application/Agents/Vectorization/Models/TraceImportPlanner";
import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { MOCK_VECTORIZE_TRACE } from "@/Infrastructure/Native/Mock/Config/MockVectorizationConfig";

const SQUARE = "M0 0L10 0L10 10L0 10Z";

function region(id: string, color: string, areaPct: number): VectorizeRegion
{
  return { ...MOCK_VECTORIZE_TRACE.regions[0]!, id, color, areaPct, z: Number(id.slice(1)) };
}

const TRACE: VectorizeTrace = {
  ...MOCK_VECTORIZE_TRACE,
  handle: "t1",
  regions: [region("r0", "#8b5a2b", 40), region("r1", "#8c5b2c", 5), region("r2", "#5e3b1a", 10), region("r3", "#d03030", 3)],
  geometry: { r0: SQUARE, r1: SQUARE, r2: SQUARE, r3: SQUARE },
};

describe("color parameters of an imported layer", () => {
  it.each([
    ["Чемоданы", ["Чемоданы: основной цвет", "Чемоданы: тень", "Чемоданы: красный"]],
    ["Suitcases", ["Suitcases main color", "Suitcases shadow", "Suitcases red"]],
  ])("names %s's colors by role in its language, largest first, near-identical shades as one", (name, names) => {
    const plan = TraceImportPlanner.plan(TRACE, "t1", { groups: [{ name, regions: ["r0", "r1", "r2", "r3"] }], rest: "drop" });
    const parameters = plan.layers[0]?.parameters ?? [];

    expect(parameters.map((parameter) => parameter.name)).toEqual(names);
    expect(parameters[0]?.bindings.map((binding) => binding.element)).toEqual(["t1-r0", "t1-r1"]);
    expect(plan.svg).toContain('id="t1-r1" d="M0 0L10 0L10 10L0 10Z" fill="#8b5a2b"');
  });

  it("paints a group's areas of its main color in its fill, and leaves its other areas paper and its lines as traced", () => {
    const trace: VectorizeTrace = {
      ...TRACE,
      regions: [
        { ...region("r0", "#ffffff", 30), area: true, shows: "#e8891a" },
        { ...region("r2", "#ffffff", 1), area: true, shows: "#fdfdfd" },
        region("r1", "#000000", 5),
      ],
      geometry: { r0: SQUARE, r1: SQUARE, r2: SQUARE },
    };

    const plan = TraceImportPlanner.plan(trace, "t1", { groups: [{ name: "Head", regions: ["r0", "r1", "r2"], fill: "#e8891a" }], rest: "drop" });
    const head = plan.layers[0]?.parameters.find((parameter) => parameter.bindings.some((binding) => binding.element === "t1-r0"));

    expect(plan.svg).toContain('id="t1-r0" d="M0 0L10 0L10 10L0 10Z" fill="#e8891a" stroke="#e8891a"');
    expect(head?.bindings.filter((binding) => binding.element === "t1-r0").map((binding) => binding.attribute)).toEqual(["fill", "stroke"]);
    expect(plan.svg).toContain('id="t1-r2" d="M0 0L10 0L10 10L0 10Z" fill="#ffffff"');
    expect(plan.svg).toContain('id="t1-r1" d="M0 0L10 0L10 10L0 10Z" fill="#000000"/>');
  });
});
