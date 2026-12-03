export interface ChatToolEventRecord
{
  readonly id: string;
  readonly messageId: string;
  readonly toolName: string;
  readonly args: string | null;
  readonly result: string | null;
  readonly createdAt: string;
}
