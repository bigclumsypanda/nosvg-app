import type { SecurityErrorCode } from "../Types/SecurityErrorCode";

export interface SecurityErrorPayload
{
  readonly kind: "security";
  readonly code: SecurityErrorCode;
  readonly message: string;
  readonly operation?: string;
  readonly detail?: string;
}
