export interface PiRequestAuth
{
  readonly apiKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly baseUrl?: string;
  readonly source?: string;
}
