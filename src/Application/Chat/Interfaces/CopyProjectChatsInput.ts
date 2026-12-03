export interface CopyProjectChatsInput
{
  readonly fromProjectId: string;
  readonly toProjectId: string;
  readonly packIds: readonly string[];
}
