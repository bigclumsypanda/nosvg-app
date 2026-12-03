export interface VectorizeMarksRequest
{
  readonly handle: string;
  readonly crop?: readonly [number, number, number, number];
  readonly maxSide?: number;
  readonly requestId?: string;
}
