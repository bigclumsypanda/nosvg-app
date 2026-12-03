export type CompatGateResult = { readonly status: "ok" } | { readonly status: "degraded"; readonly warnings: readonly string[] };
