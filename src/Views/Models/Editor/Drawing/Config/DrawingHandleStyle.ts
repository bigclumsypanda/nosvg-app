import { DRAWING_CHROME_COLORS } from "./DrawingPalette";

export const DRAWING_HANDLE_STYLE = {
  handleSizePx: 7,
  hitRadiusPx: 7,
  rotateOffsetPx: 22,
  nodeSizePx: 7,
  handleDotPx: 4,
  lineWidthPx: 1,
  emphasisWidthPx: 2.5,
  pickSlackPx: 4,
  ...DRAWING_CHROME_COLORS,
} as const;
