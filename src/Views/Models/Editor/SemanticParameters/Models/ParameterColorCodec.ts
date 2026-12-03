import type { RgbaColor } from "react-colorful";

export class ParameterColorCodec
{
  static parse(value: string): RgbaColor | null
  {
    const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value.trim());

    if (match === null) {
      return null;
    }

    const hex = match[1];

    if (hex === undefined) {
      return null;
    }

    const alpha = match[2] === undefined ? 255 : Number.parseInt(match[2], 16);

    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: alpha / 255,
    };
  }

  static format(color: RgbaColor, includeAlpha: boolean): string
  {
    const red = ParameterColorCodec.colorChannel(color.r);
    const green = ParameterColorCodec.colorChannel(color.g);
    const blue = ParameterColorCodec.colorChannel(color.b);
    const alpha = Math.round(Math.min(1, Math.max(0, color.a)) * 255);

    return `#${red}${green}${blue}${includeAlpha || alpha < 255 ? ParameterColorCodec.colorChannel(alpha) : ""}`;
  }

  static hasAlpha(value: string): boolean
  {
    return /^#[0-9a-f]{8}$/i.test(value.trim());
  }

  private static colorChannel(value: number): string
  {
    return Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  }
}
