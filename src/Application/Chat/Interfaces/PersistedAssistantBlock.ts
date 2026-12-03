export interface PersistedAssistantBlock
{
  readonly type: "reasoning" | "text" | "tool";
  readonly id: string;
  readonly text?: string;
  readonly toolCallId?: string;
}
