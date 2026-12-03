import type { ArtworkRevealPaint } from "../Interfaces/ArtworkRevealPaint";
import type { CanvasOutlines } from "../Interfaces/CanvasOutlines";

export const NO_OUTLINES: CanvasOutlines = { hover: null, selection: null };

export const NO_REVEALS: ReadonlyMap<string, readonly ArtworkRevealPaint[]> = new Map();
