export interface ProviderDiagnosticProvider
{
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly endpointOrigin: string | null;
  readonly credentialConfigured: boolean;
  readonly modelCount: number;
  readonly models: readonly string[];
}
