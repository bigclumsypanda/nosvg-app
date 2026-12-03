import type { SvgSanitizeLimits } from "../Types/SvgSanitizeLimits";

export interface SanitizeOptions
{
  readonly fragment?: boolean;
  readonly limits?: Partial<SvgSanitizeLimits>;
}
