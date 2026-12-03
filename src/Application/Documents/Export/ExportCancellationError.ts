import type { ExportCancellationCode } from "../Types/ExportCancellationCode";

export class ExportCancellationError extends Error
{
  readonly code: ExportCancellationCode;

  constructor(code: ExportCancellationCode, message: string)
  {
    super(message);
    this.name = "ExportCancellationError";
    this.code = code;
  }
}
