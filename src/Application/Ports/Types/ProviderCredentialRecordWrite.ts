export interface ProviderCredentialRecordWrite
{
  readonly profileId: string;
  readonly value: string | null;
  readonly expectedRevision: number | null;
}
