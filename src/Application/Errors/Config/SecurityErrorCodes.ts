import type { SecurityErrorCode } from "../Types/SecurityErrorCode";

export const SECURITY_ERROR_CODES = [
  "permission.denied",
  "path.outside_scope",
  "destination.invalid",
  "native.unavailable",
  "secure.store_unavailable",
  "secure.store_corrupt",
] as const satisfies readonly SecurityErrorCode[];
