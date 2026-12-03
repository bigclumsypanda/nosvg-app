import type { VectorizationToolContext } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolContext";
import { TraceSessionStore } from "@/Application/Agents/Vectorization/Models/TraceSessionStore";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { VectorizationEnginePort } from "@/Application/Ports/Interfaces/VectorizationEnginePort";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { PlanningPictureMagnifier } from "./Fakes/PlanningPictureMagnifier";
import CHARACTER_TRACE from "./Fixtures/Vectorize/character-trace.json";
import type { VectorizationHarness } from "./Interfaces/VectorizationHarness";
import { fixtureManifest } from "./TransactionFixtures";

export const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const PIXEL_BYTES = Uint8Array.from(atob(PIXEL), (character) => character.charCodeAt(0));

const ARTWORK =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g data-nosvg-id="base" id="base"><g data-nosvg-id="photo" id="photo"><image x="20" y="30" width="100" height="80" href="data:image/png;base64,${PIXEL}"/></g><g data-nosvg-id="turned" id="turned" transform="translate(300 10)"><image width="326" height="385" transform="rotate(90)" preserveAspectRatio="none" href="data:image/png;base64,${PIXEL}"/></g></g></svg>`;

export const TRACE = CHARACTER_TRACE as unknown as VectorizeTrace;
export const PICTURE: WorkspaceFile = { id: "f1", name: "Boy.png", mediaType: "image/png", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00Z" };

export function vectorizationHarness(trace: VectorizeTrace = TRACE, canvas?: { readonly width: number; readonly height: number }): VectorizationHarness
{
  const bridge = new MockNativeBridge();
  const ingest = SvgIngestServiceFactory.create(bridge);
  const manifest = fixtureManifest();
  const { width, height } = canvas ?? { width: 400, height: 300 };
  const artwork = canvas === undefined ? ARTWORK : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><g data-nosvg-id="base" id="base"/></svg>`;
  const layers: NoSvgManifest["layers"] = canvas === undefined ? { base: { name: "Base" }, photo: { name: "Photo" }, turned: { name: "Turned" } } : { base: { name: "Base" } };

  const engine = new TransactionEngine({
    manifest: {
      ...manifest,
      canvas: { ...manifest.canvas, viewBox: { minX: 0, minY: 0, width, height } },
      layers,
    },
    artwork,
    preview: null,
    references: {},
  }, { sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml), sanitizeDocument: (svg) => ingest.sanitizeDocument(svg) });

  const calls: string[] = [];
  const renders: RenderPngRequest[] = [];
  let dropped = false;

  const vectorizer: VectorizationEnginePort = {
    analyzeVectorization: (request) => {
      calls.push(request.options?.closes === undefined ? "analyze" : `analyze:closes:${request.options.closes.length}`);

      return Promise.resolve(trace);
    },
    vectorizationMarks: (request) => {
      calls.push(`marks:${request.crop === undefined ? "full" : "crop"}:${request.maxSide ?? 0}`);

      if (dropped) {
        dropped = false;

        return Promise.reject(new Error("this trace is no longer held by NoSVG; trace the picture again"));
      }

      return Promise.resolve(PIXEL_BYTES);
    },
    compareVectorization: (request) => {
      calls.push(`compare:${request.heatmap === true}`);

      return Promise.resolve({
        ssim: 0.91,
        regions: [{ id: "r0", iou: 0, deltaE: 20 }, { id: "r1", iou: 0.4, deltaE: 18 }, { id: "r4", iou: 0.7, deltaE: 3 }],
        worst: ["r0", "r1", "r4"],
        heatmapPngBase64: PIXEL,
      });
    },
    shareVectorizationOutline: (request) => {
      calls.push(`share:${request.outline}:${request.owners.length}`, `owners:${request.outline}:${request.owners.flat().join(",")}`);

      return Promise.resolve({ pieces: request.owners.map((_, index) => `M${index * 10} 0H${index * 10 + 8}V8H${index * 10}Z`), rest: null });
    },
    cancelVectorization: () => Promise.resolve(),
  };

  const context: VectorizationToolContext = {
    engine: vectorizer,
    sessions: new TraceSessionStore(),
    ingest,
    scopeKey: "project:pack",
    frames: { frame: () => ({ ok: true, frameId: "frame-1", engine }) },
    projectFiles: {
      files: () => [PICTURE],
      reader: { read: () => Promise.reject(new Error("not read here")), magnify: () => Promise.reject(new Error("not magnified here")) },
      magnifier: new PlanningPictureMagnifier(),
      readBytes: () => Promise.resolve(PIXEL_BYTES),
      placeable: { preparePlaceable: () => Promise.reject(new Error("not placed here")) },
      ingest,
      saveImageFromUrl: () => Promise.reject(new Error("not downloaded here")),
    },
    renderer: {
      ...bridge,
      renderPng: (request) => {
        renders.push(request);

        return Promise.resolve({ bytes: PIXEL_BYTES, width: 1, height: 1 });
      },
    },
    sortingLayers: () => [],
  };

  return { context, engine, calls, renders, dropTrace: () => void (dropped = true) };
}
