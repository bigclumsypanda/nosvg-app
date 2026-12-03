export interface ChatSessionRecord
{
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly projectId: string | null;
  readonly packId: string | null;
  readonly frameId: string | null;
  readonly archivedScope: string | null;
}
