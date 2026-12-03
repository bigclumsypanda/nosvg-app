import type { TextAlign } from "../Types/TextAlign";

export const TEXT_BOX_ATTRIBUTES = {
  width: "data-nosvg-text-width",
  align: "data-nosvg-text-align",
  wrapped: "data-nosvg-wrapped",
  hyphen: "data-nosvg-hyphen",
} as const;

export const TEXT_ALIGNS: readonly TextAlign[] = ["start", "middle", "end", "justify"];

export const TEXT_BOX_DEFAULTS = {
  lineHeightRatio: 1.25,
  fontSize: 16,
  fontFamily: "sans-serif",
  hyphen: "-",
  precision: 2,
} as const;

export const TEXT_BOX_WIDTH_RANGE = {
  minimum: 1,
  maximum: 20000,
} as const;

export const TEXT_BOX_REFLOW_ATTRIBUTES: readonly string[] = [TEXT_BOX_ATTRIBUTES.width, TEXT_BOX_ATTRIBUTES.align];
