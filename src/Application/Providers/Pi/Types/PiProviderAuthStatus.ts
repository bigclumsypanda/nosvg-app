export interface PiProviderAuthStatus
{
  readonly state: "configured" | "not-configured";
  readonly type: "api_key" | "oauth" | null;
  readonly source?: string;
}
