import type { TraceImportGroup } from "../Interfaces/TraceImportGroup";
import type { TraceImportRequest } from "../Interfaces/TraceImportRequest";
import type { TraceOrderConflict } from "../Interfaces/TraceOrderConflict";
import { TraceImportPlanError } from "./TraceImportPlanError";

export class TraceOrderSuggestion
{
  private static readonly MOVES = 6;

  static explain(
    error: unknown,
    request: TraceImportRequest,
    check: { readonly works: (candidate: TraceImportRequest) => boolean; readonly cuts: (candidate: TraceImportRequest) => number | null },
  ): unknown
  {
    if (!(error instanceof TraceImportPlanError) || error.conflict === null) {
      return error;
    }

    const cut = check.cuts(request);
    const settle = cut === null ? "" : ` (settles every conflict of this grouping, cutting ${cut} region${cut === 1 ? "" : "s"})`;
    const fixes = [...TraceOrderSuggestion.fixes(error.conflict, request, check.works), `pass overlaps: "cut" to keep your groups${settle}`];

    return new TraceImportPlanError(`${error.message}. Fix: ${fixes.join("; or ")}`, error.conflict);
  }

  private static fixes(conflict: TraceOrderConflict, request: TraceImportRequest, works: (candidate: TraceImportRequest) => boolean): string[]
  {
    const fixes: string[] = [];

    for (const region of conflict.regions.slice(0, TraceOrderSuggestion.MOVES)) {
      const owner = request.groups.find((group) => group.regions.includes(region)) ?? null;

      if (owner !== null && owner.regions.length < 2) {
        continue;
      }

      const moved = TraceOrderSuggestion.move(request, owner, region);

      if (works(moved)) {
        fixes.push(owner === null ? `name ${region} in a group of its own` : `move ${region} out of '${owner.name}' into a group of its own`);
        break;
      }
    }

    const [first, second] = conflict.groups;
    const merged = first === undefined || second === undefined ? null : TraceOrderSuggestion.merge(request, first, second);

    if (merged !== null && works(merged)) {
      fixes.push(`merge '${second}' into '${first}'`);
    }

    return fixes;
  }

  private static move(request: TraceImportRequest, owner: TraceImportGroup | null, region: string): TraceImportRequest
  {
    const groups = request.groups.map((group) => (group === owner ? { ...group, regions: group.regions.filter((id) => id !== region) } : group));
    const parent = owner?.parent;
    const alone: TraceImportGroup = { name: owner === null ? region : `${owner.name} ${region}`, regions: [region], ...(parent === undefined ? {} : { parent }) };

    return { ...request, groups: [...groups, alone] };
  }

  private static merge(request: TraceImportRequest, first: string, second: string): TraceImportRequest | null
  {
    const into = request.groups.find((group) => group.name === first);
    const from = request.groups.find((group) => group.name === second);

    if (into === undefined || from === undefined || into.parent !== from.parent) {
      return null;
    }

    const groups = request.groups
      .filter((group) => group !== from)
      .map((group) => {
        if (group === into) {
          return { ...group, regions: [...group.regions, ...from.regions] };
        }

        return group.parent === second ? { ...group, parent: first } : group;
      });

    return { ...request, groups };
  }
}
