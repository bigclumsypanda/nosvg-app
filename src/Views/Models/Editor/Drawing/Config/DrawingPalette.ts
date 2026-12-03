export const DRAWING_SWATCHES: readonly string[] = [
  "#111827",
  "#6b7280",
  "#d1d5db",
  "#ffffff",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#1e3a8a",
  "#8b5cf6",
  "#ec4899",
  "#78350f",
];

export const DRAWING_CURSOR_STYLE = {
  ringColor: "rgba(17, 24, 39, 0.75)",
  eraserRingColor: "rgba(239, 68, 68, 0.9)",
  ringWidthPx: 1,
  minimumRingRadiusPx: 3,
} as const;

export const DRAWING_CHROME_COLORS = {
  accent: "#2563eb",
  accentSoft: "rgba(37, 99, 235, 0.12)",
  node: "#ffffff",
  selectedNode: "#2563eb",
  preview: "#2563eb",
  guide: "#e11d48",
} as const;

export const DRAWING_SWATCH_PATTERNS = {
  none: "repeating-linear-gradient(45deg, transparent 0 3px, rgba(127, 127, 127, 0.5) 3px 4px)",
  gradient: "linear-gradient(90deg, #888888, #eeeeee)",
} as const;
