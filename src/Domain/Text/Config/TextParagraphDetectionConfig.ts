export const TEXT_PARAGRAPH_DETECTION = {
  sentenceEnd: /[.!?…:]["'»”’)\]]*$/u,
  shortLineRatio: 0.6,
  wrapHyphen: /\p{L}-$/u,
  lowercaseStart: /^\p{Ll}/u,
} as const;
