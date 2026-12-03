export type PackTreeDrop = { readonly outcome: "frame-reorder"; readonly frameIds: readonly string[] } | {
  readonly outcome: "layer-move";
  readonly frameId: string;
  readonly layerIds: readonly string[];
  readonly parentLayerId: string | null;
  readonly documentIndex: number;
} | { readonly outcome: "rejected"; readonly reason: string };
