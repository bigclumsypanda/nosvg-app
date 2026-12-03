export interface ProviderHttpResponse
{
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly url?: string;
}
