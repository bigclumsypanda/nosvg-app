import { COLOR_PATTERN } from "@/Domain/Parameters/Config/ParameterAttributeSets";

import { CSS_NAMED_COLORS } from "../Config/CssNamedColors";
import { RGB_FUNCTION_PATTERN, SHORT_HEX_PATTERN } from "../Config/ParameterTargetRules";

export class ParameterColorNormalizer
{
  static normalize(value: string): string | null
  {
    const trimmed = value.trim();

    if (COLOR_PATTERN.test(trimmed)) {
      return trimmed.toUpperCase();
    }

    const named = CSS_NAMED_COLORS.get(trimmed.toLowerCase());

    if (named !== undefined) {
      return named;
    }

    const shortHex = SHORT_HEX_PATTERN.exec(trimmed);

    if (shortHex !== null) {
      return `#${shortHex.slice(1).filter((digit) => digit !== undefined).map((digit) => `${digit}${digit}`).join("")}`.toUpperCase();
    }

    return ParameterColorNormalizer.fromRgbFunction(trimmed);
  }

  private static fromRgbFunction(value: string): string | null
  {
    const match = RGB_FUNCTION_PATTERN.exec(value);

    if (match === null) {
      return null;
    }

    const channels = [match[1], match[2], match[3]].map((channel) => ParameterColorNormalizer.channel(channel ?? "", 255));
    const alpha = match[4] === undefined ? null : ParameterColorNormalizer.channel(match[4], 1);

    if (channels.some((channel) => channel === null) || alpha === null && match[4] !== undefined) {
      return null;
    }

    const bytes = alpha === null || alpha === 255 ? channels : [...channels, alpha];

    return `#${bytes.map((byte) => (byte ?? 0).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }

  private static channel(raw: string, scale: number): number | null
  {
    const isPercent = raw.endsWith("%");
    const numeric = Number(isPercent ? raw.slice(0, -1) : raw);

    if (!Number.isFinite(numeric)) {
      return null;
    }

    const fraction = isPercent ? numeric / 100 : numeric / scale;

    return Math.round(Math.min(1, Math.max(0, fraction)) * 255);
  }
}
