export type AgentRunScopeInput = {
  readonly projectId: string;
  readonly packId: string;
  readonly chatId: string;
  readonly mentionedFrameIds?: readonly string[];
  readonly projectRevision: number;
};
