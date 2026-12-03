export const SORTING_LAYER_LIMITS = {
  maxLayers: 32,
  maxNameLength: 64,
  maxOrder: 32767,
} as const;

export const SORTING_LAYER_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,47}$/;
