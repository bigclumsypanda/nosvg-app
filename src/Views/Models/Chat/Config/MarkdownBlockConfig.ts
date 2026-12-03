export const MARKDOWN_BLOCK_PATTERNS = Object.freeze({
  fence: /^ {0,3}(`{3,}|~{3,})/,
  blankLine: /^\s*$/,
  unindented: /^\S/,
  listItem: /^(?:[-*+]|\d{1,9}[.)])(?:\s|$)/,
});
