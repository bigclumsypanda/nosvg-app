import { describe, expect, it } from "vitest";

import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FrameLayerGeometry } from "@/Views/Models/Editor/Workspace/Canvas/FrameLayerGeometry";
import { fixtureManifest } from "@test/TransactionFixtures";

const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g data-nosvg-id="base" id="base">`
  + `<g data-nosvg-id="tv" id="tv" data-nosvg-clip-children="#tv-screen" transform="translate(100 50)">`
  + `<rect id="tv-body" width="200" height="150"/><rect id="tv-screen" x="20" y="20" width="160" height="90"/>`
  + `<g data-nosvg-id="photo" id="photo"><rect id="photo-img" x="-50" y="-50" width="400" height="400"/></g>`
  + `</g></g></svg>`;

describe("FrameLayerGeometry", () => {
  it("measures layers only where windows let them paint", () => {
    const engine = new TransactionEngine({
      manifest: { ...fixtureManifest(), layers: { base: { name: "Base" }, tv: { name: "TV" }, photo: { name: "Photo" } } },
      artwork: ARTWORK,
      preview: null,
      references: {},
    });

    const boxes = FrameLayerGeometry.measure({
      space: { rect: { x: 0, y: 0, width: 400, height: 300 }, viewBox: { minX: 0, minY: 0, width: 400, height: 300 } },
      semantic: new LayerService(engine).project(),
      artwork: SvgTreeParser.parse(ARTWORK),
    });

    expect(boxes.find((box) => box.id === "photo")?.bounds).toEqual({ x: 120, y: 70, width: 160, height: 90 });
    expect(boxes.find((box) => box.id === "tv")?.bounds).toEqual({ x: 100, y: 50, width: 200, height: 150 });
  });
});
