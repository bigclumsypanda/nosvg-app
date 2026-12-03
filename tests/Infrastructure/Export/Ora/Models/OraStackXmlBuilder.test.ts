import { describe, expect, it } from "vitest";

import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import { OraStackXmlBuilder } from "@/Infrastructure/Export/Ora/Models/OraStackXmlBuilder";

function testSurface(nodePath: readonly number[], overrides: Partial<LayeredExportSurface> = {}): LayeredExportSurface
{
  return {
    sourceLayerId: "",
    name: "",
    visible: true,
    locked: false,
    empty: false,
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    bytes: new Uint8Array(4),
    encoding: "png",
    nodePath,
    ...overrides,
  };
}

function testPlan(): LayeredExportPlan
{
  const viewBox = { minX: 0, minY: 0, width: 8, height: 6 };

  const roots: LayeredExportNode[] = [
    { kind: "raster", sourceLayerId: "base", name: "Base & <plain>", visible: true, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
    {
      kind: "group",
      sourceLayerId: "group",
      name: "G\"roup'",
      visible: true,
      locked: true,
      children: [
        { kind: "raster", sourceLayerId: "top", name: 'Top "quoted"', visible: false, locked: false, fragmentSvg: "", empty: false, fragmentIndex: 0 },
        { kind: "raster", sourceLayerId: "empty", name: "Empty", visible: true, locked: true, fragmentSvg: "", empty: true, fragmentIndex: 0 },
      ],
    },
  ];

  return {
    revision: 1,
    layerIds: ["base", "group"],
    canvas: { width: 8, height: 6, viewBox, scaleX: 1, scaleY: 1 },
    roots,
    warnings: [],
    viewBox,
    bounds: null,
    rasterCount: 3,
    estimatedMemoryBytes: 1,
    compositeFragmentSvg: "",
  };
}

const SURFACES = [
  testSurface([0], { name: "Base & <plain>" }),
  testSurface([1, 0], { name: 'Top "quoted"', visible: false, x: -2, y: 5, width: 2, height: 2, bytes: new Uint8Array(16) }),
  testSurface([1, 1], { name: "Empty", locked: true, empty: true, bytes: new Uint8Array() }),
];

describe("ORA stack builder", () => {
  it("emits reversed stacks with escaped names, offsets and lock state", () => {
    const xml = OraStackXmlBuilder.buildXml(testPlan(), SURFACES, (nodePath) => `data/${nodePath.join("-")}.png`);

    expect(xml).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<image version="0.0.6" w="8" h="6">
  <stack>
    <stack name="G&quot;roup&apos;" isolation="isolate" composite-op="svg:src-over">
      <layer name="Empty" src="data/1-1.png" x="0" y="0" edit-locked="true" composite-op="svg:src-over"/>
      <layer name="Top &quot;quoted&quot;" src="data/1-0.png" x="-2" y="5" visibility="hidden" composite-op="svg:src-over"/>
    </stack>
    <layer name="Base &amp; &lt;plain&gt;" src="data/0.png" x="0" y="0" composite-op="svg:src-over"/>
  </stack>
</image>
`);
  });

  it("fails fast on missing surfaces and fractional offsets", () => {
    expect(() => OraStackXmlBuilder.buildXml(testPlan(), [], () => "data/x.png")).toThrow("no rendered surface");
    expect(() => OraStackXmlBuilder.buildXml(testPlan(), [testSurface([0], { x: 0.5 }), ...SURFACES.slice(1)], () => "data/x.png")).toThrow("integer x offsets");
  });
});
