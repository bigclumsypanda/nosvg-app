import type { ReferenceImageLimits } from "../Interfaces/ReferenceImageLimits";
import { CHAT_LIMITS } from "./ChatLimits";

export const DEFAULT_REFERENCE_IMAGE_LIMITS: ReferenceImageLimits = {
  maxBytes: CHAT_LIMITS.attachmentMaxBytes,
  maxDimension: 8192,
  maxPixels: 24_000_000,
  modelMaxDimension: 1280,
  modelMaxDataUrlChars: 768_000,
  maxImagesPerTurn: 5,
};
