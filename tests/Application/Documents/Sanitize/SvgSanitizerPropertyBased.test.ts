// @vitest-environment jsdom

import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { SubtreeSemanticExtractor } from "@/Application/Documents/Subtree/SubtreeSemanticExtractor";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { HOSTILE_SVG } from "@test/hostile-corpus";
import { PROPERTY_TEST_OPTIONS } from "@test/property-testing";
import { fixtureManifest } from "@test/TransactionFixtures";

const activeFragmentArbitrary = fc.constantFrom(
  `<script>alert(1)</script>`,
  `<g onclick="steal()"><rect width="1" height="1"/></g>`,
  `<image href="https://evil.example/image.png" width="1" height="1"/>`,
  `<rect fill="url(http://evil.example/paint)" width="1" height="1"/>`,
  `<style>@import url("https://evil.example/style.css")</style>`,
  `<animate attributeName="x" from="0" to="1"/>`,
  `<foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><p>unsafe</p></body></foreignObject>`,
  `<use href="javascript:alert(1)"/>`,
);

const hostileDocumentArbitrary = fc
  .array(activeFragmentArbitrary, { minLength: 1, maxLength: 5 })
  .map((fragments) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${fragments.join("")}<rect width="1" height="1"/></svg>`);

const generatedExtractionArbitrary = fc
  .uniqueArray(fc.integer({ min: 0, max: 9999 }), { minLength: 1, maxLength: 6 })
  .map((numbers) => {
    const layerIds = numbers.map((number) => `layer-${number}`);

    const definitions = numbers
      .map((_, index) => `<linearGradient id="paint-${index}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>`)
      .join("");

    const layers = layerIds
      .map((id, index) => `<g data-nosvg-id="${id}" id="${id}"><rect id="${id}-shape" x="${index}" y="0" width="1" height="1" fill="url(#paint-${index})"/></g>`)
      .join("");

    return {
      artwork: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${definitions}</defs>${layers}</svg>`,
      layerIds,
    };
  });

function localReferenceIds(svg: string): string[]
{
  return [
    ...[...svg.matchAll(/url\(\s*#([^\s)]+)\s*\)/g)].map((match) => match[1]!),
    ...[...svg.matchAll(/(?:href|xlink:href)="#([^"]+)"/g)].map((match) => match[1]!),
  ];
}

function outputIds(svg: string): Set<string>
{
  return new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!));
}

function withoutInertNamespaces(markup: string): string
{
  return markup
    .replaceAll('xmlns="http://www.w3.org/2000/svg"', "")
    .replaceAll('xmlns:xlink="http://www.w3.org/1999/xlink"', "");
}

function assertNoActiveConstructs(markup: string): void
{
  const withoutNamespaces = withoutInertNamespaces(markup);
  expect(withoutNamespaces).not.toMatch(/<\s*(script|foreignobject|style|a|animate|animatetransform|animatemotion|set|discard|feimage)\b/i);
  expect(markup).not.toMatch(/\son[a-z]+\s*=/i);
  expect(markup).not.toMatch(/javascript\s*:/i);
  expect(withoutNamespaces).not.toMatch(/(?:https?:|file:|ftp:|ws:|wss:)/i);
  expect(markup).not.toMatch(/data:(?!image\/)/i);
  expect(withoutNamespaces).not.toMatch(/url\(\s*["']?(?!(?:#|["']#))/i);
}

describe("generated sanitizer inputs", () => {
  it("always returns deterministic output without prohibited active constructs", () => {
    fc.assert(
      fc.property(hostileDocumentArbitrary, (input) => {
        const first = SvgSanitizer.sanitize(input);
        const second = SvgSanitizer.sanitize(input);

        expect(second).toEqual(first);
        assertNoActiveConstructs(first.svg);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});

describe("SVG adversarial corpus", () => {
  it.each(Object.entries(HOSTILE_SVG))("keeps %s inert or rejects it before commit", (_name, input) => {
    const result = SvgSanitizer.sanitize(input);
    assertNoActiveConstructs(result.svg);
  });
});

describe("generated extraction documents", () => {
  it("keep every local reference resolvable in extracted output", () => {
    fc.assert(
      fc.property(generatedExtractionArbitrary, ({ artwork, layerIds }) => {
        const result = SubtreeSemanticExtractor.extract({ artwork, manifest: fixtureManifest(), revision: 7 }, { layerIds });

        expect(SvgTreeParser.parse(result.svg).root.name).toBe("svg");
        expect(localReferenceIds(result.svg).every((id) => outputIds(result.svg).has(id))).toBe(true);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});
