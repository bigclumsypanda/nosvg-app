import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import { PathModel } from "@/Domain/Editing/Models/PathModel";

import type { TraceImportRequest } from "../Interfaces/TraceImportRequest";
import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";
import type { TraceSession } from "../Interfaces/TraceSession";
import type { TraceSharedOutline } from "../Interfaces/TraceSharedOutline";
import type { TraceArrangedItem } from "../Types/TraceArrangedItem";
import type { TraceEngineCalls } from "./TraceEngineCalls";
import { TraceImportPlanError } from "./TraceImportPlanError";
import { TraceImportPlanner } from "./TraceImportPlanner";

export class TraceOutlineSharing
{
  static auto(trace: VectorizeTrace, groups: readonly TraceImportRequest["groups"][number][]): string[]
  {
    const named = new Set(groups.flatMap((group) => group.regions));
    const grouped = new Set(trace.regions.filter((region) => region.area === true && named.has(region.id)).map((region) => region.id));

    return trace.regions
      .filter((region) => region.area !== true && !region.small && !named.has(region.id) && region.neighbors.some((id) => grouped.has(id)))
      .map((region) => region.id);
  }

  static async apply(session: TraceSession, request: TraceImportRequest, outlines: readonly string[], calls: TraceEngineCalls): Promise<{
    readonly session: TraceSession;
    readonly trace: VectorizeTrace;
    readonly request: TraceImportRequest;
    readonly shared: readonly TraceSharedOutline[];
  }>
  {
    let current = session;
    let trace = session.trace;
    let groups = request.groups;
    const shared: TraceSharedOutline[] = [];

    for (const outline of outlines) {
      const region = trace.regions.find((candidate) => candidate.id === outline);

      if (region === undefined || region.area === true) {
        throw new TraceImportPlanError(`'${outline}' is not a line region of trace ${trace.handle}`);
      }

      const traced = new Set(current.trace.regions.map((candidate) => candidate.id));

      const owners = TraceOutlineSharing.paintOrder(TraceImportPlanner.arrange(trace, current.handle, { ...request, groups }).items)
        .filter((layer) => !layer.regions.some((candidate) => candidate.id === outline))
        .map((layer) => ({ name: layer.group.name, regions: layer.regions.map((candidate) => candidate.id).filter((id) => !outlines.includes(id) && traced.has(id)) }))
        .filter((owner) => owner.regions.length > 0);

      const call = await calls.shareOutline(current, outline, owners.map((owner) => owner.regions));

      const pieces = owners.flatMap((owner, index) => {
        const d = call.value.pieces[index] ?? null;

        return d === null ? [] : [{ owner, d, region: TraceOutlineSharing.piece(region, `${outline}-${index + 1}`, d, owner.regions) }];
      });

      current = call.session;
      trace = TraceOutlineSharing.withPieces(trace, outline, call.value.rest, pieces);

      groups = groups.map((group) => {
        const added = pieces.filter((piece) => piece.owner.name === group.name).map((piece) => piece.region.id);

        return added.length === 0 ? group : { ...group, regions: [...group.regions, ...added] };
      });

      shared.push({ outline, groups: pieces.map((piece) => piece.owner.name), rest: call.value.rest !== null });
    }

    return { session: current, trace, request: { ...request, groups }, shared };
  }

  static note(shared: readonly TraceSharedOutline[]): string
  {
    return shared
      .map((entry) =>
        `; line ${entry.outline} shared among ${entry.groups.length} group${entry.groups.length === 1 ? "" : "s"}, each with a closed outline${entry.rest ? " (the rest stays with it)" : ""}`
      )
      .join("");
  }

  private static paintOrder(items: readonly TraceArrangedItem[]): TracePlannedLayer[]
  {
    return items.flatMap((item) => (item.kind === "layer" ? [item.layer, ...TraceOutlineSharing.paintOrder(item.parts)] : []));
  }

  private static piece(outline: VectorizeRegion, id: string, d: string, over: readonly string[]): VectorizeRegion
  {
    const bounds = PathModel.bounds(PathModel.parse(d)) ?? { x: 0, y: 0, width: 0, height: 0 };

    return {
      id,
      color: outline.color,
      areaPct: 0,
      bbox: [bounds.x, bounds.y, bounds.width, bounds.height],
      labelPoint: [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2],
      holes: 0,
      neighbors: [],
      over,
      z: outline.z,
      small: false,
    };
  }

  private static withPieces(trace: VectorizeTrace, outline: string, rest: string | null, pieces: readonly { readonly region: VectorizeRegion; readonly d: string }[]): VectorizeTrace
  {
    const geometry: Record<string, string> = { ...trace.geometry };

    if (rest === null) {
      delete geometry[outline];
    } else {
      geometry[outline] = rest;
    }

    for (const piece of pieces) {
      geometry[piece.region.id] = piece.d;
    }

    const kept = rest === null ? trace.regions.filter((region) => region.id !== outline) : trace.regions;

    return { ...trace, regions: [...kept, ...pieces.map((piece) => piece.region)], geometry };
  }
}
