import type { ProviderErrorDiagnostic } from "../Interfaces/ProviderErrorDiagnostic";

export class ProviderOperationError extends Error
{
  readonly diagnostic: ProviderErrorDiagnostic;

  constructor(diagnostic: ProviderErrorDiagnostic)
  {
    super(diagnostic.message);
    this.name = "ProviderOperationError";
    this.diagnostic = diagnostic;
  }
}
