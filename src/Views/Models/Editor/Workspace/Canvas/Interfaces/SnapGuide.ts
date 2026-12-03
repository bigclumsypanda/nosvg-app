export type SnapGuide = {
  readonly kind: "align";
  readonly axis: "x" | "y";
  readonly position: number;
  readonly from: number;
  readonly to: number;
} | {
  readonly kind: "gap";
  readonly axis: "x" | "y";
  readonly cross: number;
  readonly from: number;
  readonly to: number;
  readonly distance: number;
};
