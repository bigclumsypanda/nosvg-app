export interface PendingWorkspaceFileUpload
{
  readonly name: string;
  readonly bytes: Promise<Uint8Array>;
}
