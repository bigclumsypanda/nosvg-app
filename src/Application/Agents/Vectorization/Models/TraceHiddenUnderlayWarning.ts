import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceImportPlan } from "../Interfaces/TraceImportPlan";

export class TraceHiddenUnderlayWarning
{
  static of(trace: VectorizeTrace, plan: TraceImportPlan): { readonly code: string; readonly message: string }[]
  {
    const dropped = new Set(plan.dropped.map((region) => region.id));
    const picture = trace.width * trace.height;
    const { hiddenUnderlayVisible, hiddenUnderlayBox } = VECTORIZATION_LIMITS;

    const hidden = trace.regions.filter((region) => {
      const [, , width, height] = region.bbox;
      const large = picture > 0 && (width * height) / picture >= hiddenUnderlayBox;

      if (region.background === true || dropped.has(region.id) || region.areaPct > hiddenUnderlayVisible || !large) {
        return false;
      }

      const own = plan.regionLayers[region.id];

      const covering = new Set(
        trace.regions.filter((other) => other.over?.includes(region.id) === true).map((other) => plan.regionLayers[other.id]).filter((layer) => layer !== undefined && layer !== own),
      );

      return covering.size >= 2;
    });

    if (hidden.length === 0) {
      return [];
    }

    const ids = hidden.map((region) => region.id).join(", ");

    return [{
      code: "hidden-underlay",
      message: `${ids} ${hidden.length === 1 ? "is" : "are"} hidden under the parts of several layers and show${
        hidden.length === 1 ? "s" : ""
      } through when one of them moves or is deleted; if the parts are meant to move, import again without ${ids} (rest: "drop", named in no group)`,
    }];
  }
}
