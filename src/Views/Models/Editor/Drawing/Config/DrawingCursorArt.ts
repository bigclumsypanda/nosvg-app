export const DRAWING_CURSOR_ART = {
  dropper: {
    paths: ["m2 22 1-1h3l9-9", "M3 21v-3l9-9", "m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"],
    hotspot: { x: 2, y: 22 },
    fallback: "crosshair",
  },
  fill: {
    paths: ["m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z", "m5 2 5 5", "M2 13h15", "M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"],
    hotspot: { x: 20, y: 22 },
    fallback: "crosshair",
  },
  bend: {
    paths: ["M3 18c3-8 15-8 18 0", "M12 6v6", "m9.5 9.5 2.5 2.5 2.5-2.5"],
    hotspot: { x: 12, y: 12 },
    fallback: "grab",
  },
  rotate: {
    paths: ["M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8", "M21 3v5h-5"],
    hotspot: { x: 12, y: 12 },
    fallback: "grab",
  },
} as const;

export const DRAWING_RING_TOOLS: ReadonlySet<string> = new Set(["pen", "brush", "marker", "airbrush", "eraser"]);

export const DRAWING_CROSSHAIR_TOOLS: ReadonlySet<string> = new Set(["bezier", "line", "rect", "ellipse", "star", "spiral"]);

export const DRAWING_HANDLE_CURSORS = {
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
} as const;
