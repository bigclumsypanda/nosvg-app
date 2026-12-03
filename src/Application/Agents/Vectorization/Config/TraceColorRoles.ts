import type { TraceColorLanguage } from "../Types/TraceColorLanguage";
import type { TraceColorRole } from "../Types/TraceColorRole";

export const TRACE_COLOR_ROLE_NAMES = {
  en: { only: "color", main: "main color", shadow: "shadow", highlight: "highlight", tone: "tone" },
  ru: { only: "цвет", main: "основной цвет", shadow: "тень", highlight: "блик", tone: "оттенок" },
} as const satisfies Record<TraceColorLanguage, Record<Exclude<TraceColorRole, "named"> | "tone", string>>;

export const TRACE_COLOR_SHADE = {
  maxHueDegrees: 20,
  neutralChroma: 8,
  minLightnessDistance: 6,
  maxSwatchDistance: 20,
} as const;
