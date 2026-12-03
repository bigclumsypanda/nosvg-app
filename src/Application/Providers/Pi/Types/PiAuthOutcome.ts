import type { PiAuthErrorCategory } from "./PiAuthErrorCategory";
import type { PiAuthUnsupportedReason } from "./PiAuthUnsupportedReason";

export type PiAuthOutcome = { readonly status: "completed" } | { readonly status: "cancelled" } | {
  readonly status: "unsupported";
  readonly reason: PiAuthUnsupportedReason;
  readonly message: string;
} | {
  readonly status: "failed";
  readonly category: PiAuthErrorCategory;
  readonly message: string;
};
