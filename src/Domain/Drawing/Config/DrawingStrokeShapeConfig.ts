import type { DrawingStrokeShape } from "../Types/DrawingStrokeShape";
import type { DrawingToolKind } from "../Types/DrawingToolKind";

export const SHAPE_BY_TOOL: Partial<Record<DrawingToolKind, DrawingStrokeShape>> = {
  pen: "freehand",
  brush: "freehand",
  marker: "freehand",
  airbrush: "freehand",
  line: "line",
  rect: "rect",
  ellipse: "ellipse",
  text: "text",
};

export const CLOSED_SHAPES: ReadonlySet<DrawingStrokeShape> = new Set<DrawingStrokeShape>(["rect", "ellipse"]);
