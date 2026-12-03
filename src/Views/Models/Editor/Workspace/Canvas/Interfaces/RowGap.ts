import type { AxisSpan } from "./AxisSpan";

export type RowGap = {
  readonly before: AxisSpan;
  readonly after: AxisSpan;
  readonly size: number;
};
