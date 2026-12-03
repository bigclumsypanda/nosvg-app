import type { FrameRect } from "./FrameRect";

export type FramePlacement = {
  readonly rect: FrameRect;
  readonly rects: Readonly<Record<string, FrameRect>>;
  readonly pushedCount: number;
};
