// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import { TraceAutoGrouping } from "@/Application/Agents/Vectorization/Models/TraceAutoGrouping";
import { TraceDialogImport } from "@/Application/Agents/Vectorization/Models/TraceDialogImport";
import { TracePreviewRuns } from "@/Application/Agents/Vectorization/Models/TracePreviewRuns";
import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { VectorizeAnalyzeRequest } from "@/Application/Ports/Interfaces/VectorizeAnalyzeRequest";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { PICTURE, TRACE, vectorizationHarness } from "@test/VectorizationFixtures";

const IMPORT = { source: { ok: true as const, source: { sha256: PICTURE.sha256 }, label: PICTURE.name }, frameId: "frame-1", transparent: true };
const SETTINGS: TraceDialogSettings = { detail: 0.5, transparent: true };

describe("trace dialog", () => {
  it("drops a preview a newer run took over and stops that run in the engine", async () => {
    const requests: VectorizeAnalyzeRequest[] = [];
    const finish: Array<(trace: VectorizeTrace) => void> = [];
    const cancelled: string[] = [];

    const engine: VectorizationEnginePort = {
      analyzeVectorization: (request) => {
        requests.push(request);

        return new Promise((resolve) => finish.push(resolve));
      },
      cancelVectorization: (requestId) => {
        cancelled.push(requestId);

        return Promise.resolve();
      },
      vectorizationMarks: () => Promise.reject(new Error("not used")),
      compareVectorization: () => Promise.reject(new Error("not used")),
      shareVectorizationOutline: () => Promise.reject(new Error("not used")),
    };

    const runs = new TracePreviewRuns(engine, () => 0);
    const first = runs.run({ sha256: PICTURE.sha256 }, SETTINGS);
    const second = runs.run({ sha256: PICTURE.sha256 }, { ...SETTINGS, detail: 1 });

    finish.forEach((resolve) => resolve(TRACE));

    await expect(first).resolves.toBeNull();

    const preview = await second;

    expect(cancelled).toEqual([requests[0]?.requestId]);
    expect(requests[1]?.options).toEqual({ detail: 1 });
    expect(preview?.regions).toBe(TRACE.regions.length);
    expect(preview?.svg).toMatch(/^<svg /u);
  });

  it("imports the automatic grouping as color-named layers in one Undo step", async () => {
    const { context, engine } = vectorizationHarness();
    const request = TraceAutoGrouping.request(TRACE, true);

    expect(TraceAutoGrouping.request(TRACE, true)).toEqual(request);
    expect(request.groups.slice(0, 3)).toEqual([{ name: "Skin", regions: ["r0"] }, { name: "Cream", regions: ["r1"] }, { name: "Skin 2", regions: ["r2"] }]);

    const onPaper: VectorizeTrace = { ...TRACE, regions: TRACE.regions.map((region) => region.id === "r2" ? { ...region, background: true } : region) };
    const kept = TraceAutoGrouping.request(onPaper, true).groups.flatMap((group) => group.regions);

    expect(kept).not.toContain("r2");

    const outcome = await TraceDialogImport.run({ context, isCurrent: () => true }, { ...IMPORT, trace: TRACE }, new AbortController().signal);
    const names = Object.values(engine.manifest.layers).map((layer) => layer.name);

    expect(outcome.ok).toBe(true);
    expect(names).toEqual(expect.arrayContaining(["Traced outlines", "Skin", "Brown 2", "Dark green"]));
    expect(engine.artwork).not.toContain("<script");

    engine.undo();

    expect(Object.values(engine.manifest.layers).map((layer) => layer.name)).toEqual(["Base", "Photo", "Turned"]);
  });

  it("commits nothing once the project or Pack moved on, or the dialog closed, while the sanitizer ran", async () => {
    const { context, engine } = vectorizationHarness();
    const revision = engine.revision;
    let current = true;
    const aborts = new AbortController();
    let onSanitize = (): void => undefined;

    const ingest = {
      ...context.ingest,
      ingestDocument: (svg: string) => {
        onSanitize();

        return context.ingest.ingestDocument(svg);
      },
    };

    const scope = { context: { ...context, ingest }, isCurrent: () => current };

    onSanitize = () => void (current = false);

    const moved = await TraceDialogImport.run(scope, { ...IMPORT, trace: TRACE }, aborts.signal);

    current = true;
    onSanitize = () => aborts.abort();

    const closed = await TraceDialogImport.run(scope, { ...IMPORT, trace: TRACE }, aborts.signal).catch((error: unknown) => ({ ok: false as const, error: String(error) }));

    current = false;

    const before = await TraceDialogImport.run(scope, { ...IMPORT, trace: TRACE }, new AbortController().signal);

    expect([moved.ok, closed.ok, before.ok]).toEqual([false, false, false]);
    expect(engine.revision).toBe(revision);
  });
});
