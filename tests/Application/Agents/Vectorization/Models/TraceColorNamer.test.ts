import { describe, expect, it } from "vitest";

import { TraceColorNamer } from "@/Application/Agents/Vectorization/Models/TraceColorNamer";

describe("TraceColorNamer", () => {
  it("names a color by its swatch only when one is near, else a neutral tone", () => {
    const names = (hex: string): string | undefined => TraceColorNamer.name("Стойка", [{ color: "#202020", area: 10, targets: [] }, { color: hex, area: 1, targets: [] }])[1]?.name;

    expect(names("#e5d477")).toBe("Стойка: светло-жёлтый");
    expect(names("#ff1493")).toBe("Стойка: оттенок");
  });
});
