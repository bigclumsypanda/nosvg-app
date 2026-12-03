// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { SvgSubtreeRejectedError } from "@/Domain/Transactions/Engine/Models/SvgSubtreeRejectedError";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

function engineWithRealSanitizer(): TransactionEngine
{
  const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());

  return new TransactionEngine({ manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK, preview: null, references: {} }, { sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml) });
}

describe("AI subtree sanitization", () => {
  it("commits safe AI fragments through the shared pipeline", () => {
    const engine = engineWithRealSanitizer();

    const result = engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "door",
          index: null,
          subtreeXml: '<rect data-nosvg-id="door-handle" id="door-handle" x="1" y="1" width="4" height="4" fill="#d4af37"/>',
        },
      ],
    });

    expect(result.revision).toBe(2);
    expect(engine.artwork).toContain('data-nosvg-id="door-handle"');
  });

  it("normalizes hostile AI fragments into inert content before commit", () => {
    const engine = engineWithRealSanitizer();

    const result = engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "wall",
          index: null,
          subtreeXml: '<g data-nosvg-id="roof"><script>hack()</script><rect width="1" height="1" onclick="x()" fill="url(http://evil.example/paint)"/></g>',
        },
      ],
    });

    expect(result.revision).toBe(2);
    expect(engine.artwork).toContain('data-nosvg-id="roof"');
    expect(engine.artwork).not.toContain("script");
    expect(engine.artwork).not.toContain("onclick");
    expect(engine.artwork).not.toContain("evil.example");
  });

  it("rejects an AI fragment that sanitizes to nothing (zero partial mutation)", () => {
    const engine = engineWithRealSanitizer();

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [
          {
            type: "replace_subtree",
            targetId: "door",
            subtreeXml: '<script>hack()</script><style>@import url("http://evil/x");</style>',
          },
        ],
      })
    ).toThrow(SvgSubtreeRejectedError);

    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("sanitizes hostile full-document replacements through document mode", () => {
    const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());

    const engine = new TransactionEngine({ manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK, preview: null, references: {} }, {
      sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml),
      sanitizeDocument: (svg) => ingest.sanitizeDocument(svg),
    });

    const hostile = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>hack()</script><g data-nosvg-id="wall" id="wall" onclick="x()"><rect width="10" height="10"/></g></svg>`;

    const result = engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        {
          type: "system_replace",
          manifest: fixtureManifest(),
          artwork: hostile,
          preview: null,
          references: {},
        },
      ],
    });

    expect(result.revision).toBe(2);
    expect(engine.artwork).not.toContain("script");
    expect(engine.artwork).not.toContain("onclick");
    expect(engine.artwork).toContain('data-nosvg-id="wall"');
  });

  it("rejects a hostile full-document replacement on an uninjected engine", () => {
    const engine = new TransactionEngine({
      manifest: fixtureManifest(),
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [
          {
            type: "system_replace",
            manifest: fixtureManifest(),
            artwork: `<svg xmlns="http://www.w3.org/2000/svg"><g onclick="x()"><rect width="1" height="1"/></g></svg>`,
            preview: null,
            references: {},
          },
        ],
      })
    ).toThrow(SvgSubtreeRejectedError);

    expect(engine.revision).toBe(1);
  });

  it("AI fragments use exactly the sanitizeSvg used by import", () => {
    const hostile = '<g data-nosvg-id="w"><script>hack()</script><rect width="1" height="1" onclick="x()"/></g>';
    const viaImport = SvgSanitizer.sanitize(hostile, { fragment: true });
    expect(viaImport.errors).toEqual([]);
    expect(SvgIngestServiceFactory.create(new MockNativeBridge()).sanitizeFragment(hostile)).toBe(viaImport.svg);
  });
});
