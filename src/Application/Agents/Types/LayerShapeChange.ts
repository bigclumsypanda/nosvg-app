export type LayerShapeChange =
  | { readonly action: "replace"; readonly id: string; readonly svg: string }
  | {
    readonly action: "insert";
    readonly svg: string;
    readonly into?: string;
    readonly before?: string;
  }
  | { readonly action: "remove"; readonly id: string }
  | { readonly action: "split"; readonly id: string }
  | { readonly action: "thickness"; readonly id: string; readonly by: number };
