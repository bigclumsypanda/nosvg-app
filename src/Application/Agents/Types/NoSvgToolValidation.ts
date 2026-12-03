import type { NoSvgToolInput } from "./NoSvgToolInput";

export type NoSvgToolValidation = { readonly ok: true; readonly value: NoSvgToolInput } | { readonly ok: false; readonly reason: string };
