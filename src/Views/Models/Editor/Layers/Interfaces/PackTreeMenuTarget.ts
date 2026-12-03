export type PackTreeMenuTarget = { readonly kind: "frame"; readonly frameId: string; readonly nodeId: string } | {
  readonly kind: "layers";
  readonly frameId: string;
  readonly layerIds: readonly string[];
} | { readonly kind: "background" };
