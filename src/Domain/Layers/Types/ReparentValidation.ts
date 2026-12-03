import type { ReparentValidationReason } from "./ReparentValidationReason";

export type ReparentValidation = { readonly allowed: true; readonly reason: null } | {
  readonly allowed: false;
  readonly reason: Exclude<ReparentValidationReason, null>;
};
