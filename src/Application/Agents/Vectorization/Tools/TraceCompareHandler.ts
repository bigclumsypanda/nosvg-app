import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import { DocumentReadEncoding } from "../../Models/DocumentReadEncoding";
import type { NoSvgToolHandler } from "../../Types/NoSvgToolHandler";
import type { NoSvgToolOutcome } from "../../Types/NoSvgToolOutcome";
import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceImportRecord } from "../Interfaces/TraceImportRecord";
import type { TraceSession } from "../Interfaces/TraceSession";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import { TraceEngineCalls } from "../Models/TraceEngineCalls";
import { TraceFrameMapping } from "../Models/TraceFrameMapping";
import { TraceHiddenLayers } from "../Models/TraceHiddenLayers";
import { TraceImportLink } from "../Models/TraceImportLink";
import { TraceLayerScores } from "../Models/TraceLayerScores";
import { TraceScoring } from "../Models/TraceScoring";
import { TraceSessionLookup } from "../Models/TraceSessionLookup";
import { TraceUnfinishedAreas } from "../Models/TraceUnfinishedAreas";

export class TraceCompareHandler
{
  static create(context: VectorizationToolContext): NoSvgToolHandler
  {
    return async (input, call) => {
      const session = TraceSessionLookup.find(context, input["handle"]);

      if ("error" in session) {
        return { ok: false, error: session.error };
      }

      const custom = Array.isArray(input["layerIds"]);
      const requested = custom ? (input["layerIds"] as string[]) : [];

      if (custom && requested.length === 0) {
        return { ok: false, error: "layerIds must name at least one layer" };
      }

      const frame = context.frames.frame(typeof input["frameId"] === "string" ? input["frameId"] : session.lastImport?.frameId);

      if (!frame.ok) {
        return { ok: false, error: frame.error };
      }

      const remembered = context.sessions.importedHandles(context.scopeKey, session.label).length > 0;
      const imported = session.lastImport ?? (remembered ? undefined : await TraceCompareHandler.restore(session, frame, requested));

      if (imported === undefined) {
        return { ok: false, error: TraceCompareHandler.notImported(context, session) };
      }

      const layerIds = custom ? requested : TraceCompareHandler.importLayers(imported, frame.engine);

      if (layerIds.length === 0) {
        return { ok: false, error: `the layers of trace ${session.handle}'s import are gone from the frame; pass layerIds to score other layers` };
      }

      const compared = await TraceScoring.score(context, { session, imported, engine: frame.engine, layerIds, heatmap: input["heatmap"] === true }, call.signal);
      const best = Math.max(imported.best ?? compared.value.ssim, compared.value.ssim);
      const baseline = imported.ssim === undefined && (imported.restored !== true || (layerIds.length === 1 && layerIds[0] === imported.layerId));
      const record: TraceImportRecord = { ...imported, ...(baseline ? { ssim: compared.value.ssim } : {}), best };

      context.sessions.update(context.scopeKey, { ...compared.session, lastImport: record });

      return TraceCompareHandler.outcome(compared.session, compared.value, {
        record,
        previousBest: imported.best,
        engine: frame.engine,
        scored: layerIds,
        scoresImport: !custom,
      });
    };
  }

  private static importLayers(imported: TraceImportRecord, engine: TransactionEngine): string[]
  {
    const layers = engine.manifest.layers;

    if (layers[imported.layerId] !== undefined) {
      return [imported.layerId];
    }

    return [...new Set(Object.values(imported.regionLayers))].filter((layerId) => layers[layerId] !== undefined);
  }

  private static async restore(session: TraceSession, frame: { readonly frameId: string; readonly engine: TransactionEngine }, layerIds: readonly string[]): Promise<TraceImportRecord | undefined>
  {
    const { artwork, manifest } = frame.engine.treeState();
    const links = TraceImportLink.imports(manifest.layers, session, await TraceImportLink.sourceKey(session.source));
    const link = TraceImportLink.pick(links, artwork, layerIds);

    if (link === undefined) {
      return undefined;
    }

    return { frameId: frame.frameId, layerId: link.layerId, regionLayers: TraceImportLink.regionLayers(artwork, link, session.trace), sourceToFrame: link.sourceToFrame, restored: true };
  }

  private static notImported(context: VectorizationToolContext, session: TraceSession): string
  {
    const [earlier] = context.sessions.importedHandles(context.scopeKey, session.label);

    if (earlier === undefined) {
      return `trace ${session.handle} has not been imported yet; run import_trace first`;
    }

    return `trace ${session.handle} has not been imported; ${earlier} of the same picture was: compare with handle ${earlier} (layerIds takes any layers, such as ones you redrew)`;
  }

  private static outcome(session: TraceSession, comparison: VectorizeComparison, input: {
    readonly record: TraceImportRecord;
    readonly previousBest: number | undefined;
    readonly engine: TransactionEngine;
    readonly scored: readonly string[];
    readonly scoresImport: boolean;
  }): NoSvgToolOutcome
  {
    const { record } = input;
    const mapping = new TraceFrameMapping(record.sourceToFrame);
    const regions = new Map(session.trace.regions.map((region) => [region.id, region]));
    const labeled = new Set(session.trace.regions.filter((region) => !region.small).map((region) => region.id));

    const layers = input.engine.manifest.layers;

    const kept = (id: string): boolean => {
      if (record.restored === true && Object.keys(record.regionLayers).length === 0) {
        return regions.get(id)?.background !== true;
      }

      const layer = record.regionLayers[id];

      return layer !== undefined && layers[layer] !== undefined;
    };

    const worst = comparison.regions
      .filter((score) => labeled.has(score.id) && kept(score.id) && regions.get(score.id)?.area !== true)
      .sort((left, right) => left.iou - right.iou || right.deltaE - left.deltaE)
      .slice(0, VECTORIZATION_LIMITS.worstRegions)
      .map((score) => {
        const bbox = regions.get(score.id)?.bbox;
        const box = bbox === undefined ? null : mapping.box(bbox);

        return {
          id: score.id,
          iou: score.iou,
          deltaE: score.deltaE,
          layer: record.regionLayers[score.id],
          ...(box === null ? {} : { box: [box.x, box.y, box.width, box.height].map((value) => Math.round(value)) }),
        };
      });

    const names = (layerId: string): string => layers[layerId]?.name ?? layerId;

    const artwork = input.engine.treeState().artwork;

    const unfinished = TraceUnfinishedAreas.of(comparison, {
      regions,
      isScored: (id) => labeled.has(id) && kept(id),
      regionLayers: record.regionLayers,
      artwork,
      mapping,
      names,
    });

    const regionLayers = Object.fromEntries(Object.entries(record.regionLayers).filter(([id]) => kept(id)));
    const scores = input.scoresImport ? TraceLayerScores.of(comparison, { trace: session.trace, regionLayers, names }) : [];

    const heatmap = comparison.heatmapPngBase64;
    const tree = artwork;
    const hidden = input.scored.map((layerId) => TraceHiddenLayers.hiddenAt(tree, layerId)).find((id) => id !== null) ?? null;

    const hiddenNote = ` — the scored layers are inside hidden layer '${hidden ?? ""}', so this scores an empty render; show it first`;
    const verdict = hidden === null ? TraceCompareHandler.verdict(comparison.ssim, record.ssim, input.previousBest) : hiddenNote;

    return {
      ok: true,
      summary: `${session.handle}: SSIM ${comparison.ssim} against the source${verdict}; worst imported regions ${worst.map((score) => score.id).join(", ") || "none"}`
        + TraceUnfinishedAreas.note(unfinished.count, unfinished.listed.length),
      data: {
        handle: session.handle,
        scored: input.scored,
        ssim: comparison.ssim,
        ...(record.ssim === undefined ? {} : { importSsim: record.ssim }),
        best: record.best,
        worst,
        ...(unfinished.listed.length === 0 ? {} : { unfinished: unfinished.listed }),
        ...(scores.length === 0 ? {} : { layers: scores }),
        ...(heatmap === undefined ? {} : { image: TraceEngineCalls.image(DocumentReadEncoding.decodeBase64(heatmap)) }),
      },
    };
  }

  private static verdict(ssim: number, importSsim: number | undefined, previousBest: number | undefined): string
  {
    if (importSsim === undefined) {
      return "";
    }

    const delta = Math.round((ssim - importSsim) * 1000) / 1000;
    const { equalMargin, regressionMargin } = VECTORIZATION_LIMITS;

    if (delta < -regressionMargin) {
      return ` — WORSE than the plain import (${importSsim}, ${delta}): undo or fix what you changed`;
    }

    if (delta < -equalMargin) {
      return ` — slightly below the plain import (${importSsim}, ${delta}): fine for cleaner geometry that looks right; do not chase it`;
    }

    if (previousBest !== undefined && ssim < previousBest - regressionMargin) {
      return ` — below the best so far (${previousBest})`;
    }

    return delta > equalMargin ? ` — better than the plain import (${importSsim}, +${delta})` : ` — as good as the plain import (${importSsim})`;
  }
}
