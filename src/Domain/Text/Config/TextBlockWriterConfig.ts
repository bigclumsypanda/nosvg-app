import { TEXT_BOX_ATTRIBUTES } from "./TextBoxConfig";

export const TEXT_BLOCK_REWRITTEN_ATTRIBUTES: ReadonlySet<string> = new Set([
  "x",
  "y",
  "dx",
  "dy",
  "rotate",
  "text-anchor",
  "textLength",
  "lengthAdjust",
  TEXT_BOX_ATTRIBUTES.width,
  TEXT_BOX_ATTRIBUTES.align,
]);

export const TEXT_LINE_PLACEMENT_ATTRIBUTES: ReadonlySet<string> = new Set([
  "x",
  "y",
  "dx",
  "dy",
  "rotate",
  "text-anchor",
  "word-spacing",
  "textLength",
  "lengthAdjust",
  TEXT_BOX_ATTRIBUTES.wrapped,
  TEXT_BOX_ATTRIBUTES.hyphen,
]);
