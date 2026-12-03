import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";

export type TraceArrangedItem = { readonly kind: "region"; readonly region: VectorizeRegion; readonly group: TracePlannedLayer | null } | {
  readonly kind: "layer";
  readonly layer: TracePlannedLayer;
  readonly parts: readonly TraceArrangedItem[];
};
