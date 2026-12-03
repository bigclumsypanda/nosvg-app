import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";

const FIXTURE_ROOT = new URL("../../../fixtures/rendering/", import.meta.url);
const MANIFEST_PATH = fileURLToPath(new URL("manifest.json", FIXTURE_ROOT));

export type RenderFixtureId = "small" | "medium" | "large";

export interface RenderFixtureParameter
{
  readonly id: string;
  readonly kind: ParameterKind;
  readonly element: string;
  readonly attribute: string;
}

export interface RenderFixtureLayer
{
  readonly id: string;
  readonly name: string;
  readonly parameters: readonly RenderFixtureParameter[];
}

export interface RenderFixture
{
  readonly id: RenderFixtureId;
  readonly file: string;
  readonly baseline: string;
  readonly width: number;
  readonly height: number;
  readonly maxInputBytes: number;
  readonly maxPixels: number;
  readonly subtreeLayerId: string;
  readonly semanticLayers: readonly RenderFixtureLayer[];
  readonly coverage: readonly string[];
}

export interface RenderComparisonThresholds
{
  readonly meanAbsChannelBudget: number;
  readonly meanLumaBudget: number;
  readonly maxChannelDelta: number;
  readonly changedPixelRatioBudget: number;
  readonly changedPixelDelta: number;
}

interface RenderFixtureManifest
{
  readonly fixtures: readonly RenderFixture[];
  readonly comparison: RenderComparisonThresholds;
  readonly engineCompatibilityKey: string;
}

const manifest = readJson<RenderFixtureManifest>(MANIFEST_PATH);

export const RENDER_FIXTURES = manifest.fixtures;
export const RENDER_COMPARISON_THRESHOLDS = manifest.comparison;

export function getRenderFixture(id: RenderFixtureId): RenderFixture
{
  const fixture = RENDER_FIXTURES.find((candidate) => candidate.id === id);

  if (fixture === undefined) {
    throw new Error(`unknown render fixture '${id}'`);
  }

  return fixture;
}

export function readRenderFixtureSvg(fixture: RenderFixture): string
{
  return readFileSync(new URL(fixture.file, FIXTURE_ROOT), "utf8");
}

export function readRenderFixtureBaseline(fixture: RenderFixture): Uint8Array
{
  return new Uint8Array(readFileSync(new URL(fixture.baseline, FIXTURE_ROOT)));
}

export function renderFixtureManifest(fixture: RenderFixture): NoSvgManifest
{
  const layers = Object.fromEntries(fixture.semanticLayers.map((layer) => [layer.id, layerMetadata(layer)]));

  return {
    format: { id: "nosvg/document", version: 1 },
    document: {
      uuid: "123e4567-e89b-12d3-a456-426614174000",
      name: `${fixture.id} render fixture`,
      createdAt: "2026-09-07T00:00:00Z",
      updatedAt: "2026-09-07T00:00:00Z",
    },
    canvas: {
      viewBox: { minX: 0, minY: 0, width: fixture.width, height: fixture.height },
      width: fixture.width,
      height: fixture.height,
      preserveAspectRatio: "xMidYMid meet",
      units: "px",
    },
    layers,
  };
}

function layerMetadata(layer: RenderFixtureLayer): NoSvgManifest["layers"][string]
{
  return {
    name: layer.name,
    tags: ["render-fixture"],
    params: layer.parameters.map(parameterDefinition),
  };
}

function parameterDefinition(parameter: RenderFixtureParameter): ParameterDef
{
  const defaultValue = parameter.kind === "color" ? "#38bdf8" : 1;

  return {
    id: parameter.id,
    name: parameter.id,
    kind: parameter.kind,
    default: defaultValue,
    bindings: [
      {
        kind: "attribute",
        element: parameter.element,
        attribute: parameter.attribute,
      },
    ],
  };
}

function readJson<T>(path: string): T
{
  return JSON.parse(readFileSync(path, "utf8")) as T;
}
