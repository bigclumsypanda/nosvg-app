import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { VectorizeShapeFit } from "@/Application/Ports/Types/VectorizeShapeFit";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceRegionQuery } from "../Interfaces/TraceRegionQuery";
import type { TraceScene } from "../Interfaces/TraceScene";
import type { TraceSession } from "../Interfaces/TraceSession";

export class TraceSceneGraphFormatter
{
  static overview(session: TraceSession): TraceScene
  {
    const { trace, handle } = session;
    const listed = trace.regions.filter((region) => !region.small);

    const ends = trace.ends ?? [];
    const closes = trace.closes ?? [];

    const opening = TraceSceneGraphFormatter.opening(closes.length);
    const detailed = trace.regions.length > VECTORIZATION_LIMITS.detailedRegions;

    const parts = [
      `${handle}: ${trace.width}×${trace.height} traced as outlines`,
      ...(detailed ? [TraceSceneGraphFormatter.tooDetailed(trace.regions.length)] : []),
      `${listed.length} regions`,
      ...(trace.small.count === 0 ? [] : [`${trace.small.count} small regions not listed`]),
      ...(ends.length === 0 ? [] : [`${ends.length} line ends stop inside areas (ends): a part whose lines stop there (a leg, a sleeve) opens into its neighbor; ${opening}`]),
    ];

    const summary = `${parts.join("; ")}. The image labels every region.`;

    const header = {
      handle,
      size: [trace.width, trace.height],
      palette: trace.palette,
      small: { count: trace.small.count, area: trace.small.areaPct },
      ...(detailed ? { detailed: true } : {}),
      ...(ends.length === 0 ? {} : { ends: ends.map(([x, y]) => [Math.round(x), Math.round(y)]) }),
      ...(closes.length === 0 ? {} : { closes: closes.map((close) => close.map((value) => Math.round(value))) }),
    };

    const regions = TraceSceneGraphFormatter.fit(listed, TraceSceneGraphFormatter.room(summary, header), (region) => TraceSceneGraphFormatter.record(region, false));

    const firstOmitted = listed[regions.length];

    if (firstOmitted === undefined) {
      return { summary, scene: { ...header, regions } };
    }

    const more = `${listed.length - regions.length} more not shown; the full region list continues at position ${
      trace.regions.indexOf(firstOmitted)
    }: get_trace_regions {handle: "${handle}", offset: ${trace.regions.indexOf(firstOmitted)}}`;

    return { summary, scene: { ...header, regions, more } };
  }

  static page(session: TraceSession, query: TraceRegionQuery): TraceScene
  {
    const { trace, handle } = session;
    const matching = TraceSceneGraphFormatter.matching(trace, query);
    const window = matching.slice(query.offset, query.offset + query.limit);
    const scope = `${query.within === undefined ? "regions" : `regions within ${query.within}`}${query.box === undefined ? "" : " in the box"}`;
    const draft = `${handle}: ${window.length} of ${matching.length} ${scope} from ${query.offset}`;
    const header = { handle, ...(query.within === undefined ? {} : { within: query.within }), total: matching.length, offset: query.offset };
    const regions = TraceSceneGraphFormatter.fit(window, TraceSceneGraphFormatter.room(draft, header), (region) => TraceSceneGraphFormatter.record(region, true));
    const next = query.offset + regions.length;

    return {
      summary: `${handle}: ${regions.length} of ${matching.length} ${scope} from ${query.offset}`,
      scene: { ...header, regions, ...(next < matching.length ? { next } : {}) },
    };
  }

  private static room(summary: string, header: Readonly<Record<string, unknown>>): number
  {
    const fixed = summary.length + JSON.stringify({ ...header, regions: [] }).length + VECTORIZATION_LIMITS.continuationChars;

    return Math.max(0, VECTORIZATION_LIMITS.sceneChars - fixed);
  }

  private static matching(trace: VectorizeTrace, query: TraceRegionQuery): readonly VectorizeRegion[]
  {
    return trace.regions.filter((region) => {
      const inScope = query.within === undefined || region.parent === query.within;
      const large = query.minArea === undefined || region.areaPct >= query.minArea;
      const placed = query.box === undefined || TraceSceneGraphFormatter.meets(region.bbox, query.box);

      return inScope && large && placed && region.id !== query.within;
    });
  }

  private static meets(box: readonly number[], area: readonly number[]): boolean
  {
    const [x, y, width, height] = box as [number, number, number, number];
    const [ax, ay, aw, ah] = area as [number, number, number, number];

    return x < ax + aw && ax < x + width && y < ay + ah && ay < y + height;
  }

  private static fit(regions: readonly VectorizeRegion[], chars: number, describe: (region: VectorizeRegion) => Record<string, unknown>): Record<string, unknown>[]
  {
    const records: Record<string, unknown>[] = [];
    let used = 0;

    for (const region of regions) {
      const record = describe(region);
      const size = JSON.stringify(record).length + 1;

      if (used + size > chars) {
        break;
      }

      records.push(record);
      used += size;
    }

    return records;
  }

  private static record(region: VectorizeRegion, full: boolean): Record<string, unknown>
  {
    return {
      id: region.id,
      color: region.color,
      area: region.areaPct,
      box: region.bbox.map((value) => Math.round(value)),
      ...(region.parent === undefined ? {} : { on: region.parent }),
      ...(region.background === true ? { background: true } : {}),
      ...TraceSceneGraphFormatter.kind(region),
      ...TraceSceneGraphFormatter.over(region),
      ...(region.fit === undefined ? {} : { fit: TraceSceneGraphFormatter.shape(region.fit) }),
      ...(region.same === undefined ? {} : { same: region.same.mirrored === true ? `${region.same.id} mirrored` : region.same.id }),
      ...(full && region.neighbors.length > 0 ? { next: region.neighbors.slice(0, 8) } : {}),
      ...(full && region.small ? { small: true } : {}),
    };
  }

  private static tooDetailed(count: number): string
  {
    return `too detailed for outline tracing (${count} regions): it keeps the form of flat, vector-like line art, not of shaded or detailed pictures — `
      + "use a simpler source (generate one in flat vector style) or draw it yourself rather than importing this";
  }

  private static opening(suggested: number): string
  {
    if (suggested === 0) {
      return "no suggested close splits a part there (the image marks the ends) — close an opening yourself only where a part has no area of its own";
    }

    const segments = suggested === 1 ? "1 segment that splits" : `${suggested} segments, each splitting`;

    return `closes suggests ${segments} an area there in two — trace again with closes: the ones that separate real parts (a leg from the body)`;
  }

  private static kind(region: VectorizeRegion): Record<string, unknown>
  {
    if (region.area !== true) {
      return {};
    }

    return { kind: "area", ...(region.shows === undefined ? {} : { shows: region.shows }) };
  }

  private static over(region: VectorizeRegion): Record<string, unknown>
  {
    const over = (region.over ?? []).filter((id) => id !== region.parent).slice(0, VECTORIZATION_LIMITS.overRegions);

    return over.length === 0 ? {} : { over };
  }

  private static shape(fit: VectorizeShapeFit): Record<string, unknown>
  {
    const round = (values: readonly number[]): number[] => values.map((value) => Math.round(value));

    switch (fit.shape) {
      case "circle":
        return { circle: round([fit.cx, fit.cy, fit.r]), iou: fit.iou };

      case "ellipse":
        return { ellipse: round([fit.cx, fit.cy, fit.rx, fit.ry]), ...(fit.angle === 0 ? {} : { angle: Math.round(fit.angle) }), iou: fit.iou };

      case "rect":
        return { rect: round([fit.x, fit.y, fit.width, fit.height]), iou: fit.iou };

      case "ring":
        return { ring: round([fit.cx, fit.cy, fit.r, fit.inner]), iou: fit.iou, ...(fit.agree === undefined ? {} : { agree: fit.agree }) };
    }
  }
}
