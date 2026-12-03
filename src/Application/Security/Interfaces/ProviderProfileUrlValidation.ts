export interface ProviderProfileUrlValidation
{
  readonly origin: string;
  readonly isLocalInference: boolean;
  readonly warning?: "insecure-local-http";
}
