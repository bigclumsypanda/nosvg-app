import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

export interface DrawingToolCapabilities
{
  readonly width: boolean;
  readonly opacity: boolean;
  readonly smoothing: boolean;
  readonly softness: boolean;
  readonly dash: boolean;
  readonly radius: boolean;
  readonly fill: boolean;
  readonly flatCap: boolean;
}

const NONE: DrawingToolCapabilities = {
  width: false,
  opacity: false,
  smoothing: false,
  softness: false,
  dash: false,
  radius: false,
  fill: false,
  flatCap: false,
};

const FREEHAND: DrawingToolCapabilities = { ...NONE, width: true, opacity: true, smoothing: true, softness: true, dash: true, flatCap: true };

const SHAPE: DrawingToolCapabilities = { ...NONE, width: true, opacity: true, softness: true, dash: true, fill: true };

export const DRAWING_TOOL_CAPABILITIES = {
  select: NONE,
  node: NONE,
  pen: FREEHAND,
  brush: FREEHAND,
  marker: FREEHAND,
  airbrush: FREEHAND,
  bezier: { ...NONE, width: true, opacity: true, dash: true, fill: true },
  eraser: { ...NONE, width: true },
  line: { ...NONE, width: true, opacity: true, softness: true, dash: true },
  rect: { ...SHAPE, radius: true },
  ellipse: SHAPE,
  star: { ...NONE, width: true, opacity: true, dash: true, fill: true },
  spiral: { ...NONE, width: true, opacity: true, dash: true },
  text: { ...NONE, width: true, opacity: true, softness: true },
  dropper: NONE,
  fill: NONE,
} satisfies Record<DrawingToolKind, DrawingToolCapabilities>;
