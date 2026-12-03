// @vitest-environment jsdom
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Resvg } from "@resvg/resvg-js";
import { ssim } from "ssim.js";
import { describe, expect, it } from "vitest";

import { ToolResultContentBuilder } from "@/Application/Agents/Tools/ToolResultContentBuilder";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import { TraceAutoGrouping } from "@/Application/Agents/Vectorization/Models/TraceAutoGrouping";
import { TraceDialogImport } from "@/Application/Agents/Vectorization/Models/TraceDialogImport";
import { TraceImageHandler } from "@/Application/Agents/Vectorization/Tools/TraceImageHandler";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import { PICTURE, vectorizationHarness } from "@test/VectorizationFixtures";

const FIXTURES = join(process.cwd(), "fixtures/vectorize");
const BASELINE = join(FIXTURES, "product-baseline.json");

const TEXT_GROWTH = 0.2;
const TEXT_SLACK = 64;

const SSIM_TOLERANCE = 0.02;

const LOOP_TOKEN_BUDGET = 3000;

interface ProductMeasure
{
  readonly toolChars: number;
  readonly layers: number;
  readonly ssim: number;
}

describe("vectorization evaluation (product)", () => {
  it("keeps every fixture's tool output and imported fidelity within the baseline", async () => {
    const measured: Record<string, ProductMeasure> = {};

    for (const file of readdirSync(join(FIXTURES, "traces")).filter((name) => name.endsWith(".json")).sort()) {
      const name = file.replace(/\.json$/u, "");
      const trace = JSON.parse(readFileSync(join(FIXTURES, "traces", file), "utf8")) as VectorizeTrace;

      measured[name] = await measure(name, trace);
    }

    if (process.env["NOSVG_VECTORIZE_UPDATE_BASELINE"] !== undefined) {
      writeFileSync(BASELINE, `${JSON.stringify(measured, null, 2)}\n`);

      return;
    }

    const baseline = JSON.parse(readFileSync(BASELINE, "utf8")) as Record<string, ProductMeasure>;
    const worse: string[] = [];

    for (const [name, now] of Object.entries(measured)) {
      worse.push(...regressions(name, now, baseline[name]));
    }

    expect(worse).toEqual([]);
  });
});

async function measure(name: string, trace: VectorizeTrace): Promise<ProductMeasure>
{
  const { context, engine } = vectorizationHarness(trace, { width: trace.width, height: trace.height });
  const traced = await TraceImageHandler.create(context)({ file: PICTURE.id }, { contextKey: "evaluation", isCurrent: () => true });

  const imported = await TraceDialogImport.run({ context, isCurrent: () => true }, {
    source: { ok: true, source: { sha256: PICTURE.sha256 }, label: name },
    trace,
    frameId: "frame-1",
    transparent: false,
  }, new AbortController().signal);

  const layers = TraceAutoGrouping.request(trace, false).groups.length;
  const artwork = DrawOrderRendering.markup(engine.artwork, engine.manifest, []);
  const source = readFileSync(join(FIXTURES, `${name}.svg`), "utf8");

  return {
    toolChars: modelText(traced) + modelText(imported),
    layers,
    ssim: Math.round(similarity(source, artwork, trace) * 1000) / 1000,
  };
}

function modelText(outcome: NoSvgToolOutcome): number
{
  if (!outcome.ok) {
    throw new Error(outcome.error);
  }

  return ToolResultContentBuilder.build(outcome).reduce((sum, block) => sum + (block.type === "text" ? block.text.length : 0), 0);
}

function similarity(source: string, artwork: string, trace: VectorizeTrace): number
{
  const picture = render(source, trace.width);
  const imported = render(artwork, trace.width);

  if (picture.width !== imported.width || picture.height !== imported.height) {
    throw new Error(`rendered ${imported.width}×${imported.height}, the picture is ${picture.width}×${picture.height}`);
  }

  return ssim(picture, imported).mssim;
}

function render(svg: string, width: number): { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number }
{
  const rendered = new Resvg(svg, { fitTo: { mode: "width", value: width }, background: "white" }).render();

  return { data: new Uint8ClampedArray(rendered.pixels), width: rendered.width, height: rendered.height };
}

function regressions(name: string, now: ProductMeasure, before: ProductMeasure | undefined): string[]
{
  if (before === undefined) {
    return [`${name}: not in the baseline (rewrite it)`];
  }

  const worse: string[] = [];

  if (now.toolChars > before.toolChars * (1 + TEXT_GROWTH) + TEXT_SLACK) {
    worse.push(`${name}: the model reads ${now.toolChars} characters, ${before.toolChars} before`);
  }

  if (now.toolChars / 4 > LOOP_TOKEN_BUDGET) {
    worse.push(`${name}: about ${Math.round(now.toolChars / 4)} tokens, over the ${LOOP_TOKEN_BUDGET}-token budget`);
  }

  if (now.ssim < before.ssim - SSIM_TOLERANCE) {
    worse.push(`${name}: imported SSIM ${now.ssim}, ${before.ssim} before`);
  }

  return worse;
}
