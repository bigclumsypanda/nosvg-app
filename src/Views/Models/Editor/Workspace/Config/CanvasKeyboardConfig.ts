import type { CanvasTool } from "../Interfaces/CanvasTool";

export const CANVAS_KEYBOARD_CONFIG = Object.freeze({
  toolKeys: Object.freeze<Readonly<Record<string, CanvasTool>>>({ v: "select", o: "outline", h: "hand", m: "move", s: "scale", r: "rotate" }),
  rulersKey: "r",
  zoomToSelectionCode: "Digit2",
  nudgeKeys: Object.freeze<Readonly<Record<string, { readonly x: number; readonly y: number }>>>({
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
  }),
});
