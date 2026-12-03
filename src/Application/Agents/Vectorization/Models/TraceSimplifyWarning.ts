import type { TraceImportPlan } from "../Interfaces/TraceImportPlan";

export class TraceSimplifyWarning
{
  static of(plan: TraceImportPlan): { readonly code: string; readonly message: string }[]
  {
    return plan.layers.flatMap((layer) => {
      const kept = layer.regions.filter((id) => plan.simplified[id]?.kept === true);

      if (kept.length === 0) {
        return [];
      }

      return [{
        code: "simplify-kept-outline",
        message: `simplify would have bent ${kept.length} region${kept.length === 1 ? "" : "s"} of '${layer.name}' out of shape (${kept.slice(0, 5).join(", ")}); they keep their traced outline`,
      }];
    });
  }
}
