export interface VectorizeShareOutlineRequest
{
  readonly handle: string;
  readonly outline: string;
  readonly owners: readonly (readonly string[])[];
  readonly requestId?: string;
}
