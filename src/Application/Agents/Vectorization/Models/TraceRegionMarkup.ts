import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { PathContour } from "@/Domain/Editing/Interfaces/PathContour";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { PathSimplifier } from "@/Domain/Editing/Models/PathSimplifier";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceImportGroup } from "../Interfaces/TraceImportGroup";
import type { TracePaperArea } from "../Interfaces/TracePaperArea";
import type { TraceRegionCut } from "../Interfaces/TraceRegionCut";
import type { TraceSimplifiedRegion } from "../Interfaces/TraceSimplifiedRegion";
import { TraceColorSpace } from "./TraceColorSpace";
import type { TraceCutLedger } from "./TraceCutLedger";
import { TraceFrameMapping } from "./TraceFrameMapping";
import { TracePrimitiveMarkup } from "./TracePrimitiveMarkup";
import { TraceRegionCutter } from "./TraceRegionCutter";

export class TraceRegionMarkup
{
  readonly fitted: Record<string, string> = {};
  readonly cuts: TraceRegionCut[] = [];
  readonly simplified: Record<string, TraceSimplifiedRegion> = {};
  readonly omitted = new Set<string>();
  readonly paper: TracePaperArea[] = [];
  readonly edged = new Set<string>();

  private readonly trace: VectorizeTrace;
  private readonly handle: string;
  private readonly mapping: TraceFrameMapping;
  private readonly ledger: TraceCutLedger;
  private readonly snaps: ReadonlyMap<string, string>;

  constructor(trace: VectorizeTrace, handle: string, layout: { readonly mapping: TraceFrameMapping; readonly ledger: TraceCutLedger; readonly snaps: ReadonlyMap<string, string> })
  {
    this.trace = trace;
    this.handle = handle;
    this.mapping = layout.mapping;
    this.ledger = layout.ledger;
    this.snaps = layout.snaps;
  }

  static elementId(handle: string, regionId: string): string
  {
    return `${handle}-${regionId}`;
  }

  static paintOf(region: VectorizeRegion, group: TraceImportGroup | null, members: readonly VectorizeRegion[]): string
  {
    if (region.area !== true || group?.fill === undefined) {
      return region.color;
    }

    const main = members
      .filter((member) => member.area === true && member.shows !== undefined)
      .reduce<VectorizeRegion | null>((largest, member) => (largest === null || member.areaPct > largest.areaPct ? member : largest), null);

    if (region.shows === undefined || main?.shows === undefined || TraceColorSpace.difference(region.shows, main.shows) <= VECTORIZATION_LIMITS.fillSameDeltaE) {
      return group.fill;
    }

    return region.color;
  }

  private static leftPaper(region: VectorizeRegion, paint: string): boolean
  {
    return region.area === true && region.background !== true && paint === region.color && region.shows !== undefined
      && TraceColorSpace.difference(region.shows, paint) > VECTORIZATION_LIMITS.fillSameDeltaE;
  }

  static snapKey(regionId: string, color: string): string
  {
    return `${regionId}|${color}`;
  }

  markup(region: VectorizeRegion, group: TraceImportGroup | null): string
  {
    const id = TraceRegionMarkup.elementId(this.handle, region.id);

    const source = this.trace.geometry[region.id];

    if (source === undefined) {
      this.omitted.add(region.id);

      return "";
    }

    const members = group === null ? [] : this.trace.regions.filter((candidate) => group.regions.includes(candidate.id));
    const paint = TraceRegionMarkup.paintOf(region, group, members);
    const fill = this.color(region.id, paint);

    if (TraceRegionMarkup.leftPaper(region, paint)) {
      this.paper.push({ region: region.id, group: group?.name ?? null, shows: region.shows ?? paint });
    }

    const cutBy = this.ledger.cutsOf(region.id);
    const fit = region.fit;

    const fits = fit !== undefined && fit.iou >= VECTORIZATION_LIMITS.fitReplaceIou;

    if (cutBy.length === 0 && group?.shapes === "fit" && fits) {
      this.fitted[region.id] = fit.shape;

      return `${TracePrimitiveMarkup.markup(fit, this.mapping, id, fill)}`;
    }

    const d = this.outline(region.id, source, cutBy, group?.simplify);

    if (d.length === 0) {
      this.omitted.add(region.id);

      return "";
    }

    if (region.area === true) {
      this.edged.add(region.id);

      const edge = TraceFrameMapping.number(VECTORIZATION_LIMITS.areaEdge * this.mapping.scale);

      return `<path id="${id}" d="${d}" fill="${fill}" stroke="${fill}" stroke-width="${edge}" stroke-linejoin="round"/>`;
    }

    return `<path id="${id}" d="${d}" fill="${fill}"/>`;
  }

  private outline(regionId: string, source: string, cutBy: readonly string[], simplify: number | undefined): string
  {
    let d = source;

    if (cutBy.length > 0) {
      const cut = TraceRegionCutter.cut(source, cutBy.flatMap((other) => this.trace.geometry[other] ?? []));

      this.cuts.push({ region: regionId, by: cutBy, removed: cut.removed });
      d = cut.d;
    }

    if (d.length === 0) {
      return "";
    }

    const framed = this.mapping.path(d);

    if (simplify === undefined) {
      return framed;
    }

    const contours = this.mapping.contours(d);
    const simplified = PathSimplifier.simplifyWithin(contours, simplify);
    const refitted = PathModel.serialize(simplified);
    const nodes = (list: readonly PathContour[]): number => list.reduce((sum, contour) => sum + contour.nodes.length, 0);

    const change = TraceRegionCutter.change(framed, refitted);
    const kept = change > VECTORIZATION_LIMITS.simplifiedChangeWarning;

    this.simplified[regionId] = { change, nodesBefore: nodes(contours), nodesAfter: kept ? nodes(contours) : nodes(simplified), kept };

    return kept ? framed : refitted;
  }

  private color(regionId: string, color: string): string
  {
    return this.snaps.get(TraceRegionMarkup.snapKey(regionId, color)) ?? color;
  }
}
