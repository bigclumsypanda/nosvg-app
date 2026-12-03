export type VectorizeShapeFit =
  | { readonly shape: "circle"; readonly cx: number; readonly cy: number; readonly r: number; readonly iou: number }
  | {
    readonly shape: "ellipse";
    readonly cx: number;
    readonly cy: number;
    readonly rx: number;
    readonly ry: number;
    readonly angle: number;
    readonly iou: number;
  }
  | { readonly shape: "rect"; readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly iou: number }
  | {
    readonly shape: "ring";
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
    readonly inner: number;
    readonly iou: number;
    readonly agree?: number;
  };
