import type { TraceSession } from "./TraceSession";

export interface TraceCall<T>
{
  readonly session: TraceSession;
  readonly value: T;
}
