export interface DocumentChatAssistantContext
{
  readonly documentId: string;
  readonly chatId: string;
  readonly profileId: string | null;
  readonly modelId: string | null;
}
