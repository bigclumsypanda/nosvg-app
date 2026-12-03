import type { ScopedToolSetDependencies } from "../Interfaces/ScopedToolSetDependencies";
import type { StandaloneToolSetDependencies } from "../Interfaces/StandaloneToolSetDependencies";

export type ExperimentalToolSetContext = { readonly kind: "scoped"; readonly dependencies: ScopedToolSetDependencies } | {
  readonly kind: "standalone";
  readonly dependencies: StandaloneToolSetDependencies;
};
