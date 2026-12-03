import type { TraceColorTarget } from "./TraceColorTarget";

export interface TraceLayerColor
{
  readonly color: string;
  readonly area: number;
  readonly targets: readonly TraceColorTarget[];
}
