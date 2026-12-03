import { FRAME_SVG_IMPORT_CONFIG } from "../Config/FrameSvgImportConfig";
import type { FrameSvgPlacementInput } from "../Interfaces/FrameSvgPlacementInput";

export class FrameSvgPlacement
{
  static transform(input: FrameSvgPlacementInput): string
  {
    const { source, target } = input;
    const scale = FrameSvgPlacement.fitScale(input);
    const centerX = input.anchor?.x ?? target.minX + target.width / 2;
    const centerY = input.anchor?.y ?? target.minY + target.height / 2;
    const translateX = centerX - (source.minX + source.width / 2) * scale;
    const translateY = centerY - (source.minY + source.height / 2) * scale;
    const parts: string[] = [];

    if (translateX !== 0 || translateY !== 0) {
      parts.push(`translate(${FrameSvgPlacement.format(translateX)} ${FrameSvgPlacement.format(translateY)})`);
    }

    if (scale !== 1) {
      parts.push(`scale(${FrameSvgPlacement.format(scale)})`);
    }

    return parts.join(" ");
  }

  private static fitScale(input: FrameSvgPlacementInput): number
  {
    const { source, target } = input;

    if (source.width <= 0 || source.height <= 0) {
      return 1;
    }

    return Math.min(1, target.width / source.width, target.height / source.height);
  }

  private static format(value: number): string
  {
    const factor = 10 ** FRAME_SVG_IMPORT_CONFIG.transformPrecision;
    const rounded = Math.round(value * factor) / factor;

    return String(Object.is(rounded, -0) ? 0 : rounded);
  }
}
