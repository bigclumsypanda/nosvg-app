import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";

export const DRAWING_SHORTCUTS = {
  toolKeys: {
    v: "select",
    a: "node",
    p: "pen",
    b: "brush",
    m: "marker",
    n: "airbrush",
    u: "bezier",
    e: "eraser",
    l: "line",
    r: "rect",
    o: "ellipse",
    s: "star",
    j: "spiral",
    t: "text",
    i: "dropper",
    g: "fill",
  } as Readonly<Record<string, DrawingToolKind | undefined>>,
  handKey: "h",
  widthKeys: {
    "[": -1,
    "]": 1,
  } as Readonly<Record<string, number | undefined>>,
  nudge: 1,
  nudgeLarge: 10,
} as const;
