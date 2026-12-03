import type { ThumbnailWarningCode } from "../Types/ThumbnailWarningCode";

export interface ThumbnailWarning
{
  readonly code: ThumbnailWarningCode;
  readonly message: string;
}
