import type { ProviderTransportErrorCode } from "../Types/ProviderTransportErrorCode";

export class ProviderTransportError extends Error
{
  readonly transportCode: ProviderTransportErrorCode;

  constructor(code: ProviderTransportErrorCode, message: string)
  {
    super(message);
    this.name = "ProviderTransportError";
    this.transportCode = code;
  }
}
