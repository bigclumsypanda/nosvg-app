export type NoSvgToolOutcome = {
  readonly ok: true;
  readonly summary?: string;
  readonly previousRevision?: number;
  readonly revision?: number;
  readonly data?: unknown;
} | { readonly ok: false; readonly error: string; readonly conflict?: boolean };
