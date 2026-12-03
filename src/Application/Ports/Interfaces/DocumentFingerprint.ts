export interface DocumentFingerprint
{
  readonly path: string;
  readonly modifiedAt: string;
  readonly sizeBytes: number;
  readonly sha256: string;
}
