export interface ChatToolEventInput
{
  readonly id: string;
  readonly toolName: string;
  readonly args?: string | null;
  readonly result?: string | null;
  readonly createdAt: string;
}
