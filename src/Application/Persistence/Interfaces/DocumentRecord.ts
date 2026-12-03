export interface DocumentRecord
{
  readonly id: string;
  readonly projectId: string | null;
  readonly filePath: string;
  readonly fileName: string;
  readonly title: string | null;
  readonly contentFingerprint: string | null;
  readonly sizeBytes: number | null;
  readonly modifiedAt: string | null;
  readonly isMissing: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}
