import type { StartupErrorCode } from "../Types/StartupErrorCode";

export interface StartupError
{
  readonly code: StartupErrorCode;
  readonly detail?: string;
}
