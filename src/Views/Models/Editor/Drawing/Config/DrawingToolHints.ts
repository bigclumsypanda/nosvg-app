import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

export const DRAWING_TOOL_HINTS: Partial<Record<DrawingToolKind, string>> = {
  pen: "freehandHint",
  brush: "freehandHint",
  marker: "freehandHint",
  airbrush: "freehandHint",
  line: "lineHint",
  rect: "boxHint",
  ellipse: "boxHint",
  bezier: "bezierHint",
  star: "starHint",
  spiral: "starHint",
};
