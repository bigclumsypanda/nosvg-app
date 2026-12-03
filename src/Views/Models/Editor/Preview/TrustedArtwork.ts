import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";

import { EMPTY_PREVIEW_SVG } from "./Config/EmptyPreviewSvg";
import type { TrustedPreviewArtwork } from "./Interfaces/TrustedPreviewArtwork";

export class TrustedArtwork
{
  // Rejected artwork mounts an inert empty SVG; never fall back to the unsanitized input.
  static sanitize(artwork: string): TrustedPreviewArtwork
  {
    try {
      const result = SvgSanitizer.sanitize(artwork);

      if (result.errors.length > 0) {
        return { markup: EMPTY_PREVIEW_SVG, warnings: result.warnings, rejected: true };
      }

      return { markup: result.svg || EMPTY_PREVIEW_SVG, warnings: result.warnings, rejected: false };
    } catch {
      return { markup: EMPTY_PREVIEW_SVG, warnings: [], rejected: true };
    }
  }
}
