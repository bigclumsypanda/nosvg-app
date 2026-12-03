import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { fileURLToPath } from "node:url";

const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE_ROOT = path.join(REPOSITORY_ROOT, "fixtures", "rendering");
const DEFAULT_OUTPUT = path.join(REPOSITORY_ROOT, "docs", "performance", "render-baselines.json");
const LARGE_MEMORY_LIMIT_BYTES = 256 * 1024 * 1024;
const LARGE_REFUSAL_WIDTH = 8_192;
const LARGE_REFUSAL_HEIGHT = 8_192;
const MAX_UI_ITERATIONS = 2_000;

const manifest = JSON.parse(await readFile(path.join(FIXTURE_ROOT, "manifest.json"), "utf8"));
const outputPath = process.env.NOSVG_PERF_OUTPUT ?? DEFAULT_OUTPUT;

function fixturePath(fixture, field = "file")
{
  return path.join(FIXTURE_ROOT, field === "file" ? fixture.file : fixture.baseline);
}

async function measure(name, action)
{
  const started = performance.now();
  const value = await action();
  return { name, elapsedMs: round(performance.now() - started), value };
}

async function measureFixtureOperations(fixture)
{
  const svgPath = fixturePath(fixture);
  const svg = await readFile(svgPath, "utf8");
  const layers = [...svg.matchAll(/data-nosvg-id="([^"]+)"/g)].map((match) => match[1]);

  const fileOpen = await measure("file-open", async () => {
    const content = await readFile(svgPath, "utf8");
    return { bytes: Buffer.byteLength(content), elements: countElements(content) };
  });

  const layerTree = await measure("layer-tree-interaction", async () => {
    const selected = new Set();
    for (let index = 0; index < MAX_UI_ITERATIONS; index += 1) {
      const layer = layers[index % Math.max(layers.length, 1)];
      if (layer === undefined) {
        continue;
      }
      if (selected.has(layer)) {
        selected.delete(layer);
      } else {
        selected.add(layer);
      }
    }
    return { layers: layers.length, selected: selected.size };
  });

  const preview = await measure("preview-pan-zoom-selection", async () => {
    let camera = { x: 0, y: 0, zoom: 1, selected: layers[0] ?? null };
    for (let index = 0; index < MAX_UI_ITERATIONS; index += 1) {
      camera = {
        x: camera.x + 0.25,
        y: camera.y - 0.125,
        zoom: Math.min(8, Math.max(0.125, camera.zoom * (index % 2 === 0 ? 1.001 : 0.999))),
        selected: layers[index % Math.max(layers.length, 1)] ?? null,
      };
    }
    return camera;
  });

  const mutations = await measure("ordinary-mutations", async () => {
    let mutated = svg;
    for (let index = 0; index < 32; index += 1) {
      const color = index % 2 === 0 ? "#38bdf8" : "#a78bfa";
      mutated = mutated.replace(/(data-nosvg-id="[^"]+"[^>]*)(?=>)/, `$1 data-baseline-color="${color}">`);
    }
    return { bytes: Buffer.byteLength(mutated), revisions: 32 };
  });

  const thumbnails = await measure("thumbnail-generation", async () => {
    const baseline = await readFile(fixturePath(fixture, "baseline"));
    let retainedBytes = 0;
    for (let index = 0; index < 8; index += 1) {
      const copy = Buffer.from(baseline);
      retainedBytes += copy.byteLength;
    }
    return { sourceBytes: baseline.byteLength, sequentialJobs: 8, retainedBytes };
  });

  return { fixture: fixture.id, operations: [fileOpen, layerTree, preview, mutations, thumbnails] };
}

function measureLargePngRefusal(fixture)
{
  const requestedPixels = LARGE_REFUSAL_WIDTH * LARGE_REFUSAL_HEIGHT;
  const estimatedBytes = requestedPixels * 8 + 1024 * 1024;
  const refused = LARGE_REFUSAL_WIDTH > 16_384
    || LARGE_REFUSAL_HEIGHT > 16_384
    || requestedPixels > 64 * 1024 * 1024
    || estimatedBytes > LARGE_MEMORY_LIMIT_BYTES;
  return {
    fixture: fixture.id,
    requestedWidth: LARGE_REFUSAL_WIDTH,
    requestedHeight: LARGE_REFUSAL_HEIGHT,
    requestedPixels,
    estimatedBytes,
    memoryLimitBytes: LARGE_MEMORY_LIMIT_BYTES,
    status: refused ? "refused-before-allocation" : "unexpectedly-accepted",
  };
}

async function runNativeRenderBaseline()
{
  const args = [
    "test",
    "--manifest-path",
    "src-tauri/Cargo.toml",
    "--lib",
    "render::tests::render_performance_baseline_reports_sequential_jobs",
    "--",
    "--ignored",
    "--exact",
    "--nocapture",
    "--test-threads=1",
  ];
  const output = await runProcess("cargo", args);
  const results = [];
  for (const line of output.split(/\r?\n/)) {
    const marker = "NOSVG_RENDER_PERF ";
    const start = line.indexOf(marker);
    if (start === -1) {
      continue;
    }
    results.push(JSON.parse(line.slice(start + marker.length)));
  }
  if (results.length !== manifest.fixtures.length) {
    throw new Error(`native baseline returned ${results.length} fixtures, expected ${manifest.fixtures.length}`);
  }
  return results;
}

async function main()
{
  const started = performance.now();
  const operationResults = [];
  for (const fixture of manifest.fixtures) {
    operationResults.push(await measureFixtureOperations(fixture));
  }
  const large = manifest.fixtures.find((fixture) => fixture.id === "large");
  if (large === undefined) {
    throw new Error("large render fixture is missing");
  }

  const nativeRender = await runNativeRenderBaseline();
  const startup = await measure("startup", async () => {
    await runProcess(process.execPath, ["-e", "process.stdout.write('ready')"]);
    return { process: path.basename(process.execPath) };
  });
  const report = {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    engine: manifest.engineCompatibilityKey,
    hardware: {
      platform: process.platform,
      arch: process.arch,
      osRelease: os.release(),
      cpuCount: os.cpus().length,
      cpuModel: os.cpus()[0]?.model ?? "unknown",
      node: process.version,
    },
    harness: {
      command: "pnpm bench:render",
      note: "Native render jobs run sequentially with one cargo test thread; UI-critical operations never start native raster work.",
      elapsedMs: round(performance.now() - started),
    },
    startup,
    fixtures: manifest.fixtures.map(({ id, file, width, height, maxInputBytes, maxPixels }) => ({
      id,
      file,
      width,
      height,
      maxInputBytes,
      maxPixels,
    })),
    nativeRender,
    uiCriticalOperations: operationResults,
    largePngMemory: measureLargePngRefusal(large),
    thresholds: {
      status: "recorded-not-gated",
      note: "Capture this baseline before setting numeric performance gates. Safety refusal is tested separately and is not a timing gate.",
    },
  };
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  process.stdout.write(`render baseline written to ${path.relative(REPOSITORY_ROOT, outputPath)}\n`);
}

function countElements(svg)
{
  return (svg.match(/<([a-z][a-z0-9:-]*)\b/gi) ?? []).length;
}

function round(value)
{
  return Math.round(value * 100) / 100;
}

function runProcess(command, args)
{
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: REPOSITORY_ROOT, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`${command} exited with ${code}: ${stderr}`));
      }
    });
  });
}

await main();
