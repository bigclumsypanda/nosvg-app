import { DEFAULT_TEXT_FONT_ID } from "@/Domain/Text/Config/TextFonts";

import type { DrawingToolSettings } from "../Interfaces/DrawingToolSettings";
import type { DrawingToolKind } from "../Types/DrawingToolKind";

export const DRAWING_WIDTH_RANGE = {
  minimum: 1,
  maximum: 96,
  step: 1,
} as const;

export const DRAWING_OPACITY_RANGE = {
  minimum: 0.05,
  maximum: 1,
  step: 0.05,
} as const;

export const DRAWING_SOFTNESS_RANGE = {
  minimum: 0,
  maximum: 40,
  step: 1,
} as const;

export const DRAWING_DASH_RANGE = {
  minimum: 0,
  maximum: 48,
  step: 1,
} as const;

export const DRAWING_RADIUS_RANGE = {
  minimum: 0,
  maximum: 120,
  step: 1,
} as const;

export const DRAWING_SMOOTHING_RANGE = {
  minimum: 0,
  maximum: 0.9,
  step: 0.05,
} as const;

export const DRAWING_DEFAULT_COLOR = "#111827";

const SOLID: Pick<DrawingToolSettings, "dash" | "radius" | "filled" | "cap" | "fontId"> = { dash: 0, radius: 0, filled: false, cap: "round", fontId: DEFAULT_TEXT_FONT_ID };

export const DRAWING_TOOL_PRESETS = {
  select: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  node: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  pen: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0.35 },
  brush: { ...SOLID, width: 16, opacity: 0.7, softness: 0, smoothing: 0.5 },
  marker: { ...SOLID, cap: "butt", width: 28, opacity: 0.35, softness: 0, smoothing: 0.5 },
  airbrush: { ...SOLID, width: 44, opacity: 0.4, softness: 12, smoothing: 0.6 },
  eraser: { ...SOLID, width: 24, opacity: 1, softness: 0, smoothing: 0 },
  line: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  rect: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  ellipse: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  text: { ...SOLID, width: 32, opacity: 1, softness: 0, smoothing: 0 },
  bezier: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  star: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0, filled: true },
  spiral: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  dropper: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
  fill: { ...SOLID, width: 4, opacity: 1, softness: 0, smoothing: 0 },
} satisfies Record<DrawingToolKind, DrawingToolSettings>;
