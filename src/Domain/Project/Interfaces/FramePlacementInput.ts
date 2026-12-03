import type { FrameId } from "../Types/FrameId";
import type { FrameLayoutEntry } from "./FrameLayoutRequest";

export type FramePlacementInput = {
  readonly entries: readonly FrameLayoutEntry[];
  readonly frameOrder: readonly FrameId[];
  readonly activeFrameId?: FrameId;
  readonly width: number;
  readonly height: number;
  readonly desiredPoint?: { readonly x: number; readonly y: number };
  readonly newFrameId: FrameId;
};
