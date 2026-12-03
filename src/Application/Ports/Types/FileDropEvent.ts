import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export type FileDropEvent = { readonly type: "enter"; readonly paths: readonly string[] } | { readonly type: "over"; readonly paths: readonly string[] } | {
  readonly type: "drop";
  readonly paths: readonly string[];
  readonly position?: Point;
} | { readonly type: "leave"; readonly paths: readonly string[] };
