export interface DocumentUpsertInput
{
  readonly id: string;
  readonly projectId?: string | null;
  readonly filePath: string;
  readonly fileName: string;
  readonly title?: string | null;
  readonly contentFingerprint?: string | null;
  readonly sizeBytes?: number | null;
  readonly modifiedAt?: string | null;
  readonly createdAt?: string;
  readonly updatedAt: string;
}
