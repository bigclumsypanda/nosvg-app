export const CHAT_LIMITS = {
  summaryMaxChars: 280,
  detailMaxChars: 2000,
  textMaxChars: 24_000,
  attachmentMaxBytes: 8 * 1024 * 1024,
  thumbnailMaxChars: 96_000,
  modelDataUrlMaxChars: 768_000,
} as const;
