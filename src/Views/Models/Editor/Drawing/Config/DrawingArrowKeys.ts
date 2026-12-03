export const DRAWING_ARROW_KEYS: Readonly<Record<string, { readonly dx: number; readonly dy: number } | undefined>> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
};
