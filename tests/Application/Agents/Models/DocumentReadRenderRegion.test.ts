import { describe, expect, it } from "vitest";

import { DocumentReadRenderRegion } from "@/Application/Agents/Models/DocumentReadRenderRegion";
import { DocumentReadToolDefinitions } from "@/Application/Agents/Tools/DocumentReadToolDefinitions";

describe("DocumentReadRenderRegion", () => {
  it("accepts a positive rectangle and rejects anything else", () => {
    expect(DocumentReadRenderRegion.validate({ x: 300, y: 350, width: 150, height: 100 })).toBeNull();
    expect(DocumentReadRenderRegion.validate({ x: 0, y: 0, width: 0, height: 10 })).toMatch(/region/);
    expect(DocumentReadRenderRegion.validate({ x: "0", y: 0, width: 10, height: 10 })).toMatch(/region/);
    expect(DocumentReadRenderRegion.validate(undefined)).toBeNull();
  });

  it("is checked by render_layer, so a broken region is refused instead of rendering the whole layer", () => {
    const renderLayer = DocumentReadToolDefinitions.create().find((tool) => tool.name === "render_layer");

    expect(renderLayer?.validate({ layerId: "document", region: { x: 0, y: 0, width: -5, height: 10 } })).toMatchObject({ ok: false });
    expect(renderLayer?.validate({ layerId: "document", region: { x: 0, y: 0, width: 5, height: 10 } })).toMatchObject({ ok: true });
  });

  it("crops by replacing the root viewBox", () => {
    const svg = DocumentReadRenderRegion.crop('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="10" height="10"/></svg>', { minX: 300, minY: 350, width: 150, height: 100 });

    expect(svg).toContain('viewBox="300 350 150 100"');
    expect(svg).toContain("<rect");
  });
});
