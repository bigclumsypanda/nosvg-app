import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { DrawingHandle } from "./DrawingHandle";

export type DrawingSelectGestureMode = {
  readonly kind: "move";
  readonly keys: readonly string[];
  readonly bounds: Rect | null;
  readonly targets: readonly Rect[];
} | {
  readonly kind: "transform";
  readonly keys: readonly string[];
  readonly handle: DrawingHandle;
  readonly bounds: Rect;
} | {
  readonly kind: "marquee";
  readonly additive: boolean;
} | { readonly kind: "none" };
