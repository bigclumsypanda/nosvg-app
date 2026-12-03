import type { PiAuthErrorCategory } from "./PiAuthErrorCategory";
import type { PiAuthUnsupportedReason } from "./PiAuthUnsupportedReason";
import type { PiRequestAuth } from "./PiRequestAuth";

export type PiAuthRefreshOutcome = { readonly status: "resolved"; readonly auth: PiRequestAuth } | { readonly status: "not-configured" } | {
  readonly status: "unsupported";
  readonly reason: PiAuthUnsupportedReason;
  readonly message: string;
} | {
  readonly status: "failed";
  readonly category: PiAuthErrorCategory;
  readonly message: string;
};
