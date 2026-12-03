export interface ChatStoreEvents
{
  readonly onSessionsChanged?: (documentId: string) => void;
  readonly onMessagesChanged?: (chatId: string) => void;
}
