export interface AgentRunScope
{
  readonly projectId: string;
  readonly packId: string;
  readonly chatId: string;
  readonly mentionedFrameIds: readonly string[];
  readonly projectRevision: number;
}
