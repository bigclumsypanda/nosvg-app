export interface RecentDocumentRecord
{
  readonly documentId: string;
  readonly filePath: string;
  readonly fileName: string;
  readonly title: string | null;
  readonly projectId: string | null;
  readonly isMissing: boolean;
  readonly openedAt: string;
  readonly editedAt: string | null;
  readonly openCount: number;
  readonly pinned: boolean;
}
