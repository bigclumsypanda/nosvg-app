import type { BoundsSemantics } from "../Interfaces/BoundsSemantics";

export const CANONICAL_BOUNDS_SEMANTICS: BoundsSemantics = Object.freeze({
  coordinateSpace: "root-user-space",
  source: "canonical-geometry",
  includes: Object.freeze({ fill: true, stroke: true, markers: false, filters: false }),
});
