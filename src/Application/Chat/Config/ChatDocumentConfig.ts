export const CHAT_DOCUMENT_TYPES = {
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
  ".json": "application/json",
  ".pdf": "application/pdf",
} as const;

export const CHAT_DOCUMENT_ACCEPT = Object.keys(CHAT_DOCUMENT_TYPES).join(",");
export const CHAT_DOCUMENT_MAX_CHARS = 24_000;
export const CHAT_DOCUMENT_MAX_PAGES = 30;
