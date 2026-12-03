export interface ChatSessionInput
{
  readonly id: string;
  readonly title?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly projectId: string;
  readonly packId: string;
  readonly frameId: string | null;
  readonly archivedScope?: string | null;
}
