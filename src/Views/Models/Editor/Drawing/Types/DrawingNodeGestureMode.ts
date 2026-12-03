import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import type { PathSegmentRef } from "@/Domain/Editing/Interfaces/PathSegmentRef";

import type { DrawingNodeTarget } from "../Interfaces/DrawingNodeTarget";

export type DrawingNodeGestureMode =
  | { readonly kind: "nodes"; readonly target: DrawingNodeTarget; readonly refs: readonly PathNodeRef[] }
  | { readonly kind: "handle"; readonly target: DrawingNodeTarget; readonly ref: PathNodeRef; readonly side: "in" | "out" }
  | { readonly kind: "segment"; readonly target: DrawingNodeTarget; readonly segment: PathSegmentRef; readonly t: number }
  | { readonly kind: "marquee"; readonly target: DrawingNodeTarget | null; readonly additive: boolean }
  | { readonly kind: "none" };
