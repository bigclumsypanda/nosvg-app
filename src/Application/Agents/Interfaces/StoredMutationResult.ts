export interface StoredMutationResult
{
  readonly fingerprint: string;
  readonly summary: string;
  readonly previousRevision: number;
  readonly revision: number;
  readonly data: Record<string, unknown>;
}
