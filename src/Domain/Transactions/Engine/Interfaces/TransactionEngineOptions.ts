export interface TransactionEngineOptions
{
  readonly maxHistoryEntries?: number;
  readonly maxHistoryBytes?: number;
  // Must return the sanitized fragment or throw; the built-in default guard is a fallback, never a substitute for the real sanitizer.
  readonly sanitizeSubtree?: (xml: string) => string;
  // Separate from the fragment sanitizer (it would double-wrap in <svg>); the built-in fallback is never safe for untrusted import/AI input.
  readonly sanitizeDocument?: (svg: string) => string;
}
