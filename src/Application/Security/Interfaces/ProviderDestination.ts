export interface ProviderDestination
{
  readonly url: string;
  readonly origin: string;
  readonly scheme: "http" | "https";
  readonly host: string;
  readonly isLocalInference: boolean;
  readonly warning?: "insecure-local-http";
}
