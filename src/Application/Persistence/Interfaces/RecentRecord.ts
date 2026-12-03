export interface RecentRecord
{
  readonly documentId: string;
  readonly openedAt: string;
  readonly editedAt: string | null;
  readonly openCount: number;
  readonly pinned: boolean;
}
