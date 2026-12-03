// Fallback only: untrusted import/AI input needs the real sanitizer injected. Not imported from services on purpose.
export const ACTIVE_CONTENT_PATTERNS: readonly RegExp[] = [
  /<\s*script/i,
  /<\s*foreignObject/i,
  /<\s*style/i,
  /<\s*animate/i,
  /<\s*set[\s>/]/i,
  /<\s*discard[\s>/]/i,
  /<\s*feImage/i,
  /\son[a-z]+\s*=/i,
  /javascript\s*:/i,
  // External loads the fallback cannot vouch for; the real pipeline applies the local-only URL policy.
  /(?:href|xlink:href)\s*=\s*["']\s*(https?|file|ftp):/i,
  /(?:href|xlink:href)\s*=\s*["']\s*data:text\/html/i,
];
