export class ChatContextKey
{
  static for(documentId: string, chatId: string): string
  {
    return `document:${documentId}/chat:${chatId}`;
  }
}
