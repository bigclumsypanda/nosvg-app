// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { NoSvgToolHandlerContext } from "@/Application/Agents/Interfaces/NoSvgToolHandlerContext";
import { MutationInputEnricher } from "@/Application/Agents/Models/MutationInputEnricher";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import { TraceImportDropWarning } from "@/Application/Agents/Vectorization/Models/TraceImportDropWarning";
import { TraceImportFrame } from "@/Application/Agents/Vectorization/Models/TraceImportFrame";
import { TraceImportPlanner } from "@/Application/Agents/Vectorization/Models/TraceImportPlanner";
import { TraceSessionStore } from "@/Application/Agents/Vectorization/Models/TraceSessionStore";
import { TraceUnnamedCoreWarning } from "@/Application/Agents/Vectorization/Models/TraceUnnamedCoreWarning";
import { TraceCompareHandler } from "@/Application/Agents/Vectorization/Tools/TraceCompareHandler";
import { TraceImageHandler } from "@/Application/Agents/Vectorization/Tools/TraceImageHandler";
import { TraceImportHandler } from "@/Application/Agents/Vectorization/Tools/TraceImportHandler";
import { TraceRegionsHandler } from "@/Application/Agents/Vectorization/Tools/TraceRegionsHandler";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { TRACE, vectorizationHarness } from "@test/VectorizationFixtures";

function run(handler: NoSvgToolHandler, input: Record<string, unknown>, call: Partial<NoSvgToolHandlerContext> = {}): Promise<NoSvgToolOutcome>
{
  return handler(input, { contextKey: "chat", isCurrent: () => true, ...call });
}

function data(outcome: NoSvgToolOutcome): Record<string, unknown>
{
  if (!outcome.ok) {
    throw new Error(outcome.error);
  }

  return outcome.data as Record<string, unknown>;
}

const MUTATION_TOOL = {
  name: "import_trace",
  kind: "mutation" as const,
  description: "",
  inputSchema: {},
  validate: () => ({ ok: true as const, value: {} }),
  handle: () => Promise.resolve({ ok: true as const }),
};

function modelText(outcome: NoSvgToolOutcome): string
{
  const { image: _image, ...rest } = data(outcome);

  return `${outcome.ok ? outcome.summary ?? "" : ""}\n${JSON.stringify(rest)}`;
}

describe("outline tracing tools", () => {
  it("shows a trace's labeled regions and image within the token budget", async () => {
    const { context, calls } = vectorizationHarness();
    const outcome = await run(TraceImageHandler.create(context), { file: "boy.png" });
    const scene = data(outcome);

    expect(scene).toMatchObject({ handle: "t1", size: [TRACE.width, TRACE.height], image: { mediaType: "image/png", width: 1, height: 1 } });
    expect((scene["regions"] as { id: string }[]).every((region) => region.id.startsWith("r"))).toBe(true);
    expect(calls).toEqual(["analyze", "marks:full:768"]);
    expect(modelText(outcome).length).toBeLessThanOrEqual(2048);
  });

  it("says a picture that falls apart into too many regions is too detailed to trace", async () => {
    const crumbs = Array.from({ length: 135 }, (_, index) => ({ ...TRACE.regions[0]!, id: `r${index}`, small: true }));
    const { context } = vectorizationHarness({ ...TRACE, regions: crumbs });
    const outcome = await run(TraceImageHandler.create(context), { file: "boy.png" });

    expect(outcome.ok && outcome.summary).toContain("too detailed for outline tracing (135 regions)");
    expect(data(outcome)).toMatchObject({ detailed: true });
  });

  it("pages the regions on a region and caps a long scene graph", async () => {
    const { context } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const details = data(await run(TraceRegionsHandler.create(context), { handle: "t1", within: "r2", marks: true }));

    expect(details).toMatchObject({ within: "r2", total: 9, image: { mediaType: "image/png" } });
    expect(details["regions"]).toContainEqual(expect.objectContaining({ id: "r13", small: true }));

    const many: VectorizeTrace = {
      ...TRACE,
      regions: Array.from({ length: 300 }, (_, z) => ({ ...TRACE.regions[0]!, id: `r${z}`, z, small: false })),
    };

    const big = vectorizationHarness(many);
    const traced = await run(TraceImageHandler.create(big.context), { file: "f1" });
    const overview = data(traced);
    const listed = (overview["regions"] as unknown[]).length;
    const offset = Number(/offset: (\d+)/.exec(String(overview["more"]))?.[1]);
    const page = data(await run(TraceRegionsHandler.create(big.context), { handle: overview["handle"], offset, limit: 40 }));

    expect(modelText(traced).length).toBeLessThanOrEqual(6000);
    expect(offset).toBe(listed);
    expect(page).toMatchObject({ total: 300, offset: listed });
    expect((page["regions"] as { id: string }[])[0]?.id).toBe(many.regions[listed]?.id);
  });

  it("asks for a new trace once a handle is gone, and traces again a picture the engine dropped", async () => {
    const { context, calls, dropTrace } = vectorizationHarness();
    const trace = TraceImageHandler.create(context);

    for (let index = 0; index < 9; index += 1) {
      await run(trace, { file: "f1" });
    }

    expect(await run(TraceRegionsHandler.create(context), { handle: "t1" })).toMatchObject({ ok: false, error: expect.stringContaining("trace_outlines again") as unknown });

    calls.length = 0;
    dropTrace();

    expect(await run(TraceRegionsHandler.create(context), { handle: "t9", marks: true })).toMatchObject({ ok: true });
    expect(calls).toEqual(["marks:full:768", "analyze", "marks:full:768"]);
  });

  it("closes open pockets when asked, and keeps them when a dropped trace is traced again", async () => {
    const { context, calls, dropTrace } = vectorizationHarness();

    expect(await run(TraceImageHandler.create(context), { file: "f1", closes: [[10, 20, 30, 20]] })).toMatchObject({ ok: true });

    dropTrace();
    await run(TraceRegionsHandler.create(context), { handle: "t1", marks: true });

    expect(calls.filter((entry) => entry.startsWith("analyze"))).toEqual(["analyze:closes:1", "analyze:closes:1"]);
  });

  it("imports groups as nested layers with color parameters in one undoable step", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const outcome = await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Body", regions: ["r0", "r1"] }, { name: "Head", regions: ["r2", "r12", "r13"], parent: "Body" }],
      operationId: "op-1",
      baseRevision: engine.revision,
    });

    const result = data(outcome);
    const layers = Object.values(engine.manifest.layers);
    const head = layers.find((layer) => layer.name === "Head");

    expect(result["layers"]).toEqual([
      expect.objectContaining({ name: "Body", regions: ["r0", "r1"] }),
      expect.objectContaining({ name: "Head", regions: ["r2", "r12", "r13"] }),
      expect.objectContaining({ name: "Other" }),
    ]);

    expect(layers.map((layer) => layer.name)).toEqual(expect.arrayContaining(["Traced outlines", "Body", "Head", "Other"]));
    expect(head?.params?.map((parameter) => parameter.kind)).toEqual(["color"]);
    expect(engine.artwork).not.toContain("<script");
    expect(context.sessions.get("project:pack", "t1")?.lastImport?.regionLayers["r12"]).toBeDefined();

    engine.undo();

    expect(Object.values(engine.manifest.layers).map((layer) => layer.name)).toEqual(["Base", "Photo", "Turned"]);
  });

  it("warns about a hidden silhouette that would show through a moved part", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const input = { handle: "t1", groups: [{ name: "Shirt", regions: ["r1"] }, { name: "Face", regions: ["r2", "r12", "r13"] }, { name: "Legs", regions: ["r3"] }], overlaps: "cut" };
    const kept = data(await run(TraceImportHandler.create(context, context.ingest), { ...input, operationId: "op-under-1", baseRevision: engine.revision }));
    const codes = (outcome: Record<string, unknown>): string[] => ((outcome["warnings"] as { code: string }[] | undefined) ?? []).map((warning) => warning.code);

    expect(codes(kept)).toContain("hidden-underlay");

    const dropped = data(await run(TraceImportHandler.create(context, context.ingest), { ...input, rest: "drop", operationId: "op-under-2", baseRevision: engine.revision }));

    expect(codes(dropped)).not.toContain("hidden-underlay");
  });

  it("finds the regions in a box of the picture", async () => {
    const { context } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const page = data(await run(TraceRegionsHandler.create(context), { handle: "t1", box: [100, 320, 120, 80] }));
    const ids = (page["regions"] as { id: string }[]).map((region) => region.id);

    expect(ids).toEqual(["r0", "r1", "r3"]);
  });

  it("refuses unknown regions, a stale revision and a frame in drawing mode", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const importTrace = TraceImportHandler.create(context, context.ingest);
    const groups = [{ name: "Body", regions: ["r0"] }];

    expect(await run(importTrace, { handle: "t1", groups: [{ name: "Body", regions: ["r404"] }], operationId: "op-1", baseRevision: engine.revision })).toMatchObject({
      ok: false,
      error: expect.stringContaining("r404") as unknown,
    });

    expect(await run(importTrace, { handle: "t1", groups, rest: "drop", operationId: "op-2", baseRevision: engine.revision + 5 })).toMatchObject({ ok: false });

    engine.agentGate.lock("the user is drawing in this frame");

    expect(await run(importTrace, { handle: "t1", groups, rest: "drop", operationId: "op-3", baseRevision: engine.revision })).toMatchObject({ ok: false });
    expect(Object.keys(engine.manifest.layers)).toEqual(["base", "photo", "turned"]);
  });

  it("renders the import over the source's box, names the layers of the worst regions and lists what is unfinished", async () => {
    const { context, engine, calls, renders } = vectorizationHarness({
      ...TRACE,
      regions: TRACE.regions.map((region) => (region.id === "r1" ? { ...region, color: "#ffffff", area: true, shows: "#e8891a" } : region)),
    });

    await run(TraceImageHandler.create(context), { file: "f1" });

    expect(await run(TraceCompareHandler.create(context), { handle: "t1" })).toMatchObject({ ok: false, error: expect.stringContaining("import_trace") as unknown });

    const imported = data(
      await run(TraceImportHandler.create(context, context.ingest), {
        handle: "t1",
        groups: [{ name: "Body", regions: ["r1", "r4"] }],
        rest: "drop",
        operationId: "op-1",
        baseRevision: engine.revision,
      }),
    );

    const body = (imported["layers"] as { layerId: string }[])[0]?.layerId;
    const compared = data(await run(TraceCompareHandler.create(context), { handle: "t1", heatmap: true }));

    expect(renders[0]).toMatchObject({ width: TRACE.width, height: TRACE.height, sanitized: true });
    expect(renders[0]?.svg).toContain(`viewBox="0 0 ${TRACE.width} ${TRACE.height}"`);
    expect(calls.at(-1)).toBe("compare:true");
    expect(compared).toMatchObject({ ssim: 0.91, worst: [{ id: "r4", layer: body }], image: { mediaType: "image/png" } });
    expect(compared["unfinished"]).toEqual([expect.objectContaining({ id: "r1", layer: "Body", shows: "#e8891a", current: "#FFFFFF" })]);
  });

  it("keeps every region above what it painted over, and refuses a grouping that cannot", () => {
    expect(() => TraceImportPlanner.plan(TRACE, "t1", { groups: [{ name: "Back", regions: ["r0", "r2"] }, { name: "Middle", regions: ["r1"] }], rest: "drop" })).toThrow(/r2 over r1/);

    const { svg } = TraceImportPlanner.plan(TRACE, "t1", { groups: [{ name: "Front", regions: ["r1", "r2"] }], rest: "keep" });

    expect(svg.indexOf('id="t1-r0"')).toBeLessThan(svg.indexOf("<title>Front</title>"));
  });

  it("commits nothing once the run is stopped or its project or Pack is no longer current", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const importTrace = TraceImportHandler.create(context, context.ingest);
    const input = { handle: "t1", groups: [{ name: "Body", regions: ["r1"] }], rest: "drop", baseRevision: engine.revision };
    const stopped = new AbortController();
    stopped.abort();

    expect(await run(importTrace, { ...input, operationId: "op-1" }, { isCurrent: () => false })).toMatchObject({ ok: false });
    expect(await run(importTrace, { ...input, operationId: "op-2" }, { signal: stopped.signal })).toMatchObject({ ok: false });
    expect(Object.keys(engine.manifest.layers)).toEqual(["base", "photo", "turned"]);
  });

  it("imports a traced layer into its own frame, with that frame's revision", async () => {
    const { context } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { layerId: "photo" });

    const asked: unknown[] = [];
    const tool = { ...MUTATION_TOOL, completeInput: (input: Record<string, unknown>) => TraceImportFrame.complete(context, input) };

    const enriched = MutationInputEnricher.enrich(tool, { handle: "t1", groups: [] }, {
      contextKey: "chat",
      isCurrent: () => true,
      getStepNumber: () => 0,
      emit: () => undefined,
      createBase: () => ({ agentId: "agent", mode: "svg-editor", contextKey: "chat", turnId: "turn" }),
      currentRevision: (record) => {
        asked.push(record["frameId"]);

        return 7;
      },
    });

    expect(enriched).toMatchObject({ frameId: "frame-1", baseRevision: 7 });
    expect(asked).toEqual(["frame-1"]);
    expect(context.sessions.get("project:pack", "t1")?.origin).toMatchObject({ frameId: "frame-1", parentId: "base", viewport: { x: 20, y: 30, width: 100, height: 80 } });
  });

  it("imports a turned picture's trace turned with it, and compares it on the picture's own grid", async () => {
    const { context, engine, renders } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { layerId: "turned" });

    await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      frameId: "frame-1",
      groups: [{ name: "Body", regions: ["r1"] }],
      rest: "drop",
      operationId: "op-1",
      baseRevision: engine.revision,
    });

    const toFrame = context.sessions.get("project:pack", "t1")?.lastImport?.sourceToFrame;

    expect([toFrame?.a, toFrame?.b, toFrame?.c, toFrame?.d, toFrame?.e, toFrame?.f].map((value) => Math.round(value ?? NaN))).toEqual([0, 1, -1, 0, 300, 10]);

    await run(TraceCompareHandler.create(context), { handle: "t1" });

    expect(renders[0]?.svg).toContain('<g transform="matrix(0 -');
  });

  it("warns when a drop leaves out much of the picture, and points a comparison to the handle that was imported", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const outcome = await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Body", regions: ["r0"] }],
      rest: "drop",
      operationId: "op-drop",
      baseRevision: engine.revision,
    });

    expect(data(outcome)["warnings"]).toContainEqual(expect.objectContaining({ code: "dropped-area" }));

    const region = { color: "#000000", bbox: [0, 0, 1, 1] as const, labelPoint: [0, 0] as const, holes: 0, neighbors: [], z: 0, small: false };

    expect(TraceImportDropWarning.of([{ ...region, id: "r9", areaPct: 60, background: true }, { ...region, id: "r3", areaPct: 2 }])).toEqual([]);

    const based: VectorizeTrace = {
      ...TRACE,
      regions: TRACE.regions.map((region) => (["r5", "r6", "r7", "r8", "r9"].includes(region.id) ? { ...region, parent: "r1", small: true } : region)),
    };

    expect(TraceUnnamedCoreWarning.of(based, [{ name: "Head", regions: ["r2"] }], "group")).toEqual([
      { code: "unnamed-region-details", message: "r1 is in no group, so its 5 small regions went into the 'Other' layer with it; name r1 in a group to keep them" },
    ]);

    await run(TraceImageHandler.create(context), { file: "f1" });

    const compared = await run(TraceCompareHandler.create(context), { handle: "t2" });

    expect(compared.ok ? "" : compared.error).toContain("compare with handle t1");
  });

  it("writes the import in frame coordinates and measures each layer and the import's score", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const outcome = await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Body", regions: ["r0", "r1"] }],
      rest: "drop",
      operationId: "op-1",
      baseRevision: engine.revision,
    });

    const result = data(outcome);
    const body = (result["layers"] as { box: number[]; center: number[] }[])[0];
    const [x, y] = /id="t1-r1" d="M([\d.]+) ([\d.]+)/u.exec(engine.artwork)?.slice(1).map(Number) ?? [];

    expect(result["sourceToFrame"]).toEqual([0.75, 0, 0, 0.75, 80, 0]);
    expect(body).toMatchObject({ box: [149, 42, 102, 256], center: [200, 170] });
    expect(x).toBeGreaterThanOrEqual(149);
    expect(y).toBeGreaterThanOrEqual(138);
    expect(engine.artwork).not.toMatch(/data-nosvg-id="[^"]*" id="traced-picture[^"]*" transform=/u);
    expect(result["ssim"]).toBe(0.91);
    expect(outcome.ok && outcome.summary).toContain("SSIM 0.91");

    const again = data(
      await run(TraceImportHandler.create(context, context.ingest), { handle: "t1", groups: [{ name: "Body", regions: ["r0"] }], rest: "drop", operationId: "op-2", baseRevision: engine.revision }),
    );

    expect(again["warnings"]).toContainEqual(expect.objectContaining({ code: "earlier-import" }));

    const nested = await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Фигура", regions: [] }, { name: "Голова", regions: ["r2"], parent: "Фигура" }],
      rest: "drop",
      operationId: "op-3",
      baseRevision: engine.revision,
    });

    const figure = (data(nested)["layers"] as { name: string; layerId: string }[]).find((layer) => layer.name === "Фигура");

    expect(engine.artwork).toMatch(/<title>Фигура<\/title><g [^>]*><title>Голова<\/title>/u);
    expect(Object.values(engine.manifest.layers).find((layer) => layer.name === "Голова")?.params?.[0]?.id).toMatch(/^golova-/u);
    expect(figure?.layerId).toBeTruthy();
  });

  it("splits the outline no group names among the parts, each with a closed outline and no outline layer", async () => {
    const square = (x: number): string => `M${x} 10L${x + 40} 10L${x + 40} 50L${x} 50Z`;
    const base = { holes: 0, z: 0, small: false, bbox: [0, 0, 100, 60] as const, labelPoint: [0, 0] as const };

    const drawing: VectorizeTrace = {
      ...TRACE,
      width: 100,
      height: 60,
      regions: [
        { ...base, id: "r0", color: "#ffffff", areaPct: 30, area: true, shows: "#e8891a", neighbors: ["r2", "r3"] },
        { ...base, id: "r1", color: "#ffffff", areaPct: 30, area: true, shows: "#e8891a", neighbors: ["r2", "r3"], z: 1 },
        { ...base, id: "r2", color: "#000000", areaPct: 10, neighbors: ["r0", "r1"], over: ["r0", "r1"], z: 2 },
        { ...base, id: "r3", color: "#000000", areaPct: 5, neighbors: ["r0", "r1"], over: ["r0", "r1"], z: 3 },
      ],
      geometry: { r0: square(10), r1: square(50), r2: "M5 5H95V55H5Z", r3: "M5 56H95V58H5Z" },
    };

    const { context, engine, calls } = vectorizationHarness(drawing, { width: 100, height: 60 });
    await run(TraceImageHandler.create(context), { file: "f1" });

    const outcome = await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Head", regions: ["r0"], fill: "#e8891a" }, { name: "Tail", regions: ["r1"] }],
      rest: "drop",
      operationId: "op-parts",
      baseRevision: engine.revision,
    });

    expect(outcome.ok && outcome.summary).toContain("line r2 shared among 2 groups, each with a closed outline");
    expect(calls).toContain("share:r2:2");
    expect(calls).toContain("owners:r3:r0,r1");
    const warnings = JSON.stringify(data(outcome)["warnings"]);

    expect(warnings).toContain("paper-areas");
    expect(warnings).toContain("r1 (shows #e8891a) in Tail");
    expect(warnings).not.toContain("r0 (shows");

    const layers = data(outcome)["layers"] as { name: string; regions: string[] }[];

    expect(layers.map((layer) => [layer.name, layer.regions])).toEqual([["Head", ["r0", "r2-1", "r3-1"]], ["Tail", ["r1", "r2-2", "r3-2"]]]);
    expect(engine.artwork).not.toContain('id="t1-r2"');
  });

  it("names a regrouping that keeps paint order, and cuts covered parts away when asked", () => {
    const request = { groups: [{ name: "Back", regions: ["r0", "r2"] }, { name: "Middle", regions: ["r1"] }], rest: "drop" as const };

    expect(() => TraceImportPlanner.plan(TRACE, "t1", request)).toThrow(
      /Fix: move r2 out of 'Back' into a group of its own; or merge 'Middle' into 'Back'; or pass overlaps: "cut" to keep your groups \(settles every conflict of this grouping, cutting 1 region\)/u,
    );

    const head = TraceImportPlanner.plan(TRACE, "t1", { groups: [{ name: "Head", regions: ["r2"] }], rest: "drop" });

    expect([head.regionLayers["r12"], head.regionLayers["r13"]]).toEqual([head.regionLayers["r2"], head.regionLayers["r2"]]);
    expect(head.layers[0]).toMatchObject({ named: ["r2"], regions: ["r2", "r12", "r13"] });

    const flat: VectorizeTrace = { ...TRACE, regions: TRACE.regions.map((region) => (region.id === "r9" ? { ...region, small: true } : region)) };

    expect(TraceImportPlanner.plan(flat, "t1", { groups: [{ name: "Head", regions: ["r2"] }], rest: "drop" }).layers[0]?.regions).toContain("r9");

    const plan = TraceImportPlanner.plan(TRACE, "t1", { ...request, overlaps: "cut" });

    expect(plan.cuts).toEqual([expect.objectContaining({ region: "r1", by: ["r2", "r12", "r13"] })]);
    expect(plan.cuts[0]?.removed).toBeLessThan(0.05);
  });

  it("shows fitted and repeated regions, draws them as primitives and simplifies outlines on request", async () => {
    const eyes: VectorizeTrace = {
      ...TRACE,
      regions: TRACE.regions.map((region) => {
        if (region.id === "r10") {
          return { ...region, fit: { shape: "circle" as const, cx: 178, cy: 122, r: 5.6, iou: 0.97 } };
        }

        if (region.id === "r3") {
          return { ...region, fit: { shape: "ring" as const, cx: 160, cy: 364, r: 40, inner: 20, iou: 0.96 } };
        }

        return region.id === "r11" ? { ...region, same: { id: "r10", iou: 0.98 } } : region;
      }),
    };

    const { context, engine } = vectorizationHarness(eyes);
    const scene = data(await run(TraceImageHandler.create(context), { file: "f1" }));
    const regions = scene["regions"] as Record<string, unknown>[];

    expect(regions.find((region) => region["id"] === "r10")).toMatchObject({ fit: { circle: [178, 122, 6], iou: 0.97 }, on: "r2" });
    expect(regions.find((region) => region["id"] === "r1")).not.toHaveProperty("over");
    expect(regions.find((region) => region["id"] === "r5")).toMatchObject({ over: ["r1", "r2"] });
    expect(regions.find((region) => region["id"] === "r11")).toMatchObject({ same: "r10" });

    const imported = data(
      await run(TraceImportHandler.create(context, context.ingest), {
        handle: "t1",
        groups: [{ name: "Eyes", regions: ["r10", "r11"], shapes: "fit" }, { name: "Body", regions: ["r0"], simplify: 3 }, { name: "Shoes", regions: ["r3"], shapes: "fit" }],
        rest: "drop",
        operationId: "op-1",
        baseRevision: engine.revision,
      }),
    );

    const segments = (d: string): number => d.match(/[LC]/gu)?.length ?? 0;
    const body = /id="t1-r0" d="([^"]+)"/u.exec(engine.artwork)?.[1] ?? "";

    expect(imported["fitted"]).toEqual({ r10: "circle", r3: "ring" });
    expect(engine.artwork).toMatch(/<circle id="t1-r3" fill="none" stroke="#8f6550" stroke-width="15" cx="200" cy="273" r="22.5"/iu);
    expect(Object.values(engine.manifest.layers).find((layer) => layer.name === "Shoes")?.params?.[0]).toMatchObject({ kind: "color" });
    expect(imported["layers"]).toContainEqual(expect.objectContaining({ name: "Body", nodes: expect.stringMatching(/^\d+ → \d+$/u) as unknown }));
    expect(engine.artwork).toMatch(/<circle id="t1-r10" fill="#322f32" cx="213.5" cy="91.5" r="4.2"/iu);
    expect(segments(body)).toBeLessThan(segments(TRACE.geometry["r0"]!));

    const bent = TraceImportPlanner.plan(TRACE, "t1", { groups: [{ name: "Body", regions: ["r0"], simplify: 400 }], rest: "drop" });

    expect(bent.simplified["r0"]?.kept).toBe(true);
    expect(bent.svg).toContain(`d="${TRACE.geometry["r0"]!}"`);
  });

  it("calls a redraw that scores below the plain import a regression", async () => {
    const harness = vectorizationHarness();
    const scores = [0.93, 0.86, 0.92, 0.93];
    const engineCalls = harness.context.engine;

    const context = {
      ...harness.context,
      engine: { ...engineCalls, compareVectorization: () => Promise.resolve({ ssim: scores.shift() ?? 0, regions: [], worst: [] }) },
    };

    await run(TraceImageHandler.create(context), { file: "f1" });

    await run(TraceImportHandler.create(context, context.ingest), {
      handle: "t1",
      groups: [{ name: "Body", regions: ["r0"] }],
      rest: "drop",
      operationId: "op-1",
      baseRevision: harness.engine.revision,
    });

    const compared = await run(TraceCompareHandler.create(context), { handle: "t1", layerIds: ["base"] });

    expect(compared.ok && compared.summary).toContain("WORSE than the plain import (0.93, -0.07)");
    expect(data(compared)).toMatchObject({ scored: ["base"], ssim: 0.86, importSsim: 0.93, best: 0.93 });

    const close = await run(TraceCompareHandler.create(context), { handle: "t1", layerIds: ["base"] });

    expect(close.ok && close.summary).toContain("slightly below the plain import (0.93, -0.01)");

    const session = context.sessions.get("project:pack", "t1")!;

    context.sessions.update("project:pack", { ...session, lastImport: { ...session.lastImport!, layerId: "gone" } });

    const moved = data(await run(TraceCompareHandler.create(context), { handle: "t1" }));

    expect(moved["scored"]).toEqual([session.lastImport!.regionLayers["r0"]]);
  });

  it("scores an import through a new trace of its picture after a restart", async () => {
    const { context, engine, renders } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    const imported = data(
      await run(TraceImportHandler.create(context, context.ingest), {
        handle: "t1",
        groups: [{ name: "Body", regions: ["r1", "r4"] }],
        rest: "drop",
        operationId: "op-1",
        baseRevision: engine.revision,
      }),
    );

    const body = (imported["layers"] as { layerId: string }[])[0]?.layerId ?? "";
    const restarted = { ...context, sessions: new TraceSessionStore() };
    await run(TraceImageHandler.create(restarted), { file: "f1" });

    const compared = await run(TraceCompareHandler.create(restarted), { handle: "t1", layerIds: [body] });

    expect(data(compared)).toMatchObject({ scored: [body], ssim: 0.91, worst: [{ id: "r1", layer: body }, { id: "r4", layer: body }] });
    expect(data(compared)["importSsim"]).toBeUndefined();
    const view = (svg: string | undefined): string | undefined => /<g transform="([^"]+)"/u.exec(svg ?? "")?.[1];

    expect(view(renders.at(-1)?.svg)).toBe(view(renders[0]?.svg));
    expect(view(renders[0]?.svg)).toBeDefined();
  });

  it("says when an import lands in a hidden layer, and that comparing it scores an empty render", async () => {
    const { context, engine } = vectorizationHarness();
    await run(TraceImageHandler.create(context), { file: "f1" });

    engine.submit({ source: "human", baseRevision: engine.revision, operations: [{ type: "set_visibility", targetId: "base", visible: false }] });

    const imported = data(
      await run(TraceImportHandler.create(context, context.ingest), { handle: "t1", groups: [{ name: "Body", regions: ["r0"] }], rest: "drop", operationId: "op-1", baseRevision: engine.revision }),
    );

    const compared = await run(TraceCompareHandler.create(context), { handle: "t1" });

    expect(imported["warnings"]).toContainEqual(expect.objectContaining({ code: "hidden-parent", message: expect.stringContaining("hidden layer 'base'") as unknown }));
    expect(compared.ok && compared.summary).toContain("inside hidden layer 'base', so this scores an empty render");
  });
});
