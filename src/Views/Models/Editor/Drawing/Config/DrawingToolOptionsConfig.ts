import type { DrawingToolOptions } from "../Interfaces/DrawingToolOptions";

export const DRAWING_TOOL_OPTION_DEFAULTS: DrawingToolOptions = {
  starCorners: 5,
  starRatio: 0.5,
  spiralTurns: 3,
  eraserMode: "cut",
  bezierPolyline: false,
  snap: true,
};

export const DRAWING_STAR_CORNER_RANGE = { minimum: 3, maximum: 24, step: 1 } as const;

export const DRAWING_STAR_RATIO_RANGE = { minimum: 0.1, maximum: 1, step: 0.05 } as const;

export const DRAWING_SPIRAL_TURN_RANGE = { minimum: 0.5, maximum: 12, step: 0.5 } as const;

export const DRAWING_ISOLATION_ALPHA = 0.3;
