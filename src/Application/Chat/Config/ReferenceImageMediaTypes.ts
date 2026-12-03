import type { SupportedReferenceImageKind } from "../Types/SupportedReferenceImageKind";

export const SUPPORTED_MEDIA_TYPES = {
  png: "image/png",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
} satisfies Record<SupportedReferenceImageKind, string>;
