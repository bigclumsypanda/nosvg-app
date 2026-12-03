import type { Matrix2D } from "../Interfaces/Matrix2D";

export const MATRIX_EPSILON = 1e-9;

export const DEFAULT_MATRIX_PRECISION = 6;

export const IDENTITY_MATRIX: Matrix2D = Object.freeze({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: 0,
  f: 0,
});

export const TRANSFORM_ORIGIN_PATTERN = /^([-+]?(?:\d+\.?\d*|\.\d+))(?:px)?(?:[\s,]+([-+]?(?:\d+\.?\d*|\.\d+))(?:px)?)?$/;
