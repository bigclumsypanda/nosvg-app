export interface VectorizeOptions
{
  readonly detail?: number;
  readonly closes?: readonly (readonly [number, number, number, number])[];
}
