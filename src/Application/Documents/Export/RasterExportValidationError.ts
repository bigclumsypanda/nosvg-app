import type { RasterValidationCode } from "../Types/RasterValidationCode";

export class RasterExportValidationError extends Error
{
  readonly code: RasterValidationCode;
  readonly messageKey: string;
  readonly messageValues: Readonly<Record<string, number | string>>;

  constructor(code: RasterValidationCode, messageKey: string, message: string, messageValues: Readonly<Record<string, number | string>> = {})
  {
    super(message);
    this.name = "RasterExportValidationError";
    this.code = code;
    this.messageKey = messageKey;
    this.messageValues = messageValues;
  }
}
