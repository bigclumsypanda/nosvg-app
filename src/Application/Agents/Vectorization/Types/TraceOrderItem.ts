import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

import type { TracePlannedLayer } from "../Interfaces/TracePlannedLayer";

export type TraceOrderItem = { readonly kind: "layer"; readonly layer: TracePlannedLayer } | { readonly kind: "region"; readonly region: VectorizeRegion };
