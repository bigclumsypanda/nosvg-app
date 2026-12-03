import type { SVG_LIMITS } from "../Config/SvgLimits";

export type SvgSanitizeLimits = { [key in keyof typeof SVG_LIMITS]: number };
