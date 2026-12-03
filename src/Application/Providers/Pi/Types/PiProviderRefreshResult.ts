export interface PiProviderRefreshResult
{
  readonly refreshedProviderIds: readonly string[];
  readonly errors: readonly PiProviderRefreshError[];
}

export interface PiProviderRefreshError
{
  readonly providerId: string;
  readonly message: string;
}
