export interface DocumentChatThreadRef
{
  readonly getThreadId: () => string | undefined;
  readonly ensureThreadId: () => Promise<string>;
}
