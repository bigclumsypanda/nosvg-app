import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";
import type { TraceOrderItem } from "../Types/TraceOrderItem";
import type { TraceCutLedger } from "./TraceCutLedger";
import { TraceImportPlanError } from "./TraceImportPlanError";

export class TraceImportPaintOrder
{
  static order(items: readonly TraceOrderItem[], overlaps: ReadonlyMap<string, readonly string[]>, ledger?: TraceCutLedger): TraceOrderItem[]
  {
    const members = items.map((item) => TraceImportPaintOrder.regions(item));
    const reach = TraceImportPaintOrder.reachOf(overlaps);

    for (let round = 0; round <= items.length * items.length; round += 1) {
      const below = TraceImportPaintOrder.below(members, reach, ledger);
      const clash = TraceImportPaintOrder.twoWay(below) ?? TraceImportPaintOrder.cycle(below, members);

      if (clash === null) {
        return TraceImportPaintOrder.sorted(items, below, members);
      }

      if (ledger === undefined) {
        throw TraceImportPaintOrder.conflict([items[clash[0]]!, items[clash[1]]!], reach);
      }

      TraceImportPaintOrder.giveUp(clash, members, reach, ledger);
    }

    throw TraceImportPaintOrder.conflict(items, reach);
  }

  private static below(members: readonly (readonly VectorizeRegion[])[], reach: (id: string) => ReadonlySet<string>, ledger: TraceCutLedger | undefined): Set<number>[]
  {
    return members.map((uppers, upper) => {
      const lowers = new Set<number>();

      for (const [lower, regions] of members.entries()) {
        if (upper !== lower && TraceImportPaintOrder.pairs(uppers, regions, reach, ledger).length > 0) {
          lowers.add(lower);
        }
      }

      return lowers;
    });
  }

  private static pairs(
    uppers: readonly VectorizeRegion[],
    lowers: readonly VectorizeRegion[],
    reach: (id: string) => ReadonlySet<string>,
    ledger: TraceCutLedger | undefined,
  ): (readonly [string, string])[]
  {
    const found: (readonly [string, string])[] = [];

    for (const upper of uppers) {
      const reached = reach(upper.id);

      for (const lower of lowers) {
        if (reached.has(lower.id) && ledger?.isSevered(upper.id, lower.id) !== true) {
          found.push([upper.id, lower.id]);
        }
      }
    }

    return found;
  }

  private static twoWay(below: readonly Set<number>[]): readonly [number, number] | null
  {
    for (const [upper, lowers] of below.entries()) {
      for (const lower of lowers) {
        if (below[lower]!.has(upper)) {
          return [upper, lower];
        }
      }
    }

    return null;
  }

  private static cycle(below: readonly Set<number>[], members: readonly (readonly VectorizeRegion[])[]): readonly [number, number] | null
  {
    const state = below.map(() => 0);
    const path: number[] = [];

    const visit = (node: number): number[] | null => {
      state[node] = 1;
      path.push(node);

      for (const next of below[node]!) {
        if (state[next] === 1) {
          return path.slice(path.indexOf(next));
        }

        const found = state[next] === 0 ? visit(next) : null;

        if (found !== null) {
          return found;
        }
      }

      state[node] = 2;
      path.pop();

      return null;
    };

    for (const start of below.keys()) {
      const loop = state[start] === 0 ? visit(start) : null;

      if (loop !== null) {
        const edges = loop.map((node, index) => [node, loop[(index + 1) % loop.length]!] as const);

        return edges.reduce((best, edge) => (members[edge[0]]!.length * members[edge[1]]!.length < members[best[0]]!.length * members[best[1]]!.length ? edge : best));
      }
    }

    return null;
  }

  private static giveUp(clash: readonly [number, number], members: readonly (readonly VectorizeRegion[])[], reach: (id: string) => ReadonlySet<string>, ledger: TraceCutLedger): void
  {
    const [first, second] = clash;
    const byId = new Map([...members[first]!, ...members[second]!].map((region) => [region.id, region]));
    const firstOver = TraceImportPaintOrder.pairs(members[first]!, members[second]!, reach, ledger);
    const secondOver = TraceImportPaintOrder.pairs(members[second]!, members[first]!, reach, ledger);
    const cost = (pairs: readonly (readonly [string, string])[]): number => pairs.reduce((sum, [upper, lower]) => sum + TraceImportPaintOrder.shared(byId.get(upper), byId.get(lower)), 0);
    const lost = secondOver.length > 0 && (firstOver.length === 0 || cost(secondOver) <= cost(firstOver)) ? secondOver : firstOver;

    for (const [upper, lower] of lost) {
      ledger.sever(upper, lower);
    }
  }

  private static shared(left: VectorizeRegion | undefined, right: VectorizeRegion | undefined): number
  {
    if (left === undefined || right === undefined) {
      return 0;
    }

    const [lx, ly, lw, lh] = left.bbox;
    const [rx, ry, rw, rh] = right.bbox;
    const width = Math.min(lx + lw, rx + rw) - Math.max(lx, rx);
    const height = Math.min(ly + lh, ry + rh) - Math.max(ly, ry);

    return width > 0 && height > 0 ? width * height : 0;
  }

  private static sorted(items: readonly TraceOrderItem[], below: readonly Set<number>[], members: readonly (readonly VectorizeRegion[])[]): TraceOrderItem[]
  {
    const lowest = members.map((regions) => Math.min(...regions.map((region) => region.z), Number.MAX_SAFE_INTEGER));
    const placed = new Set<number>();
    const ordered: TraceOrderItem[] = [];

    while (placed.size < items.length) {
      const next = items
        .map((_, index) => index)
        .filter((index) => !placed.has(index) && [...below[index]!].every((lower) => placed.has(lower)))
        .sort((left, right) => lowest[left]! - lowest[right]!)[0]!;

      placed.add(next);
      ordered.push(items[next]!);
    }

    return ordered;
  }

  private static reachOf(overlaps: ReadonlyMap<string, readonly string[]>): (id: string) => ReadonlySet<string>
  {
    const known = new Map<string, ReadonlySet<string>>();

    return (id) => {
      const cached = known.get(id);

      if (cached !== undefined) {
        return cached;
      }

      const reached = new Set<string>();
      const stack = [id];

      while (stack.length > 0) {
        for (const lower of overlaps.get(stack.pop()!) ?? []) {
          if (!reached.has(lower)) {
            reached.add(lower);
            stack.push(lower);
          }
        }
      }

      known.set(id, reached);

      return reached;
    };
  }

  private static regions(item: TraceOrderItem): readonly VectorizeRegion[]
  {
    return item.kind === "region" ? [item.region] : TraceImportPaintOrder.layerRegions(item.layer);
  }

  private static layerRegions(layer: TracePlannedLayer): readonly VectorizeRegion[]
  {
    return [...layer.regions, ...layer.children.flatMap((child) => TraceImportPaintOrder.layerRegions(child))];
  }

  private static conflict(items: readonly TraceOrderItem[], reach: (id: string) => ReadonlySet<string>): TraceImportPlanError
  {
    const names = items.map((item) => (item.kind === "layer" ? `'${item.layer.group.name}'` : `region ${item.region.id}`));
    const [first, second] = items;
    const witnesses = first === undefined || second === undefined ? [] : [TraceImportPaintOrder.witness(first, second, reach), TraceImportPaintOrder.witness(second, first, reach)];
    const found = witnesses.filter((pair): pair is readonly [string, string] => pair !== null);
    const witness = found.length === 0 ? "" : ` (${found.map(([upper, lower]) => `${upper} over ${lower}`).join(", ")})`;

    return new TraceImportPlanError(`${names.join(" and ")} lie both above and below each other${witness}; an import keeps every region's place in paint order`, {
      groups: items.flatMap((item) => (item.kind === "layer" ? [item.layer.group.name] : [])),
      regions: [...new Set(found.flat())],
    });
  }

  private static witness(upper: TraceOrderItem, lower: TraceOrderItem, reach: (id: string) => ReadonlySet<string>): readonly [string, string] | null
  {
    const lowerIds = new Set(TraceImportPaintOrder.regions(lower).map((region) => region.id));

    for (const region of TraceImportPaintOrder.regions(upper)) {
      const hit = [...reach(region.id)].find((id) => lowerIds.has(id));

      if (hit !== undefined) {
        return [region.id, hit];
      }
    }

    return null;
  }
}
