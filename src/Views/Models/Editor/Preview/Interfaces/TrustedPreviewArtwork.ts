import type { SvgSanitizeWarning } from "@/Application/Documents/Interfaces/SvgSanitizeWarning";

export interface TrustedPreviewArtwork
{
  readonly markup: string;
  readonly warnings: readonly SvgSanitizeWarning[];
  readonly rejected: boolean;
}
