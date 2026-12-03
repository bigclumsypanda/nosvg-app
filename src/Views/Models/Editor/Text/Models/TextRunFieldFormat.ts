import { TEXT_ALIGNS, TEXT_BOX_WIDTH_RANGE } from "@/Domain/Text/Config/TextBoxConfig";
import type { TextAlign } from "@/Domain/Text/Types/TextAlign";

export class TextRunFieldFormat
{
  static widthText(width: number | undefined): string
  {
    return width === undefined ? "" : String(Math.round(width * 100) / 100);
  }

  static parseWidth(text: string): number | null | undefined
  {
    const trimmed = text.trim();

    if (trimmed.length === 0) {
      return null;
    }

    const width = Number(trimmed);
    const inRange = Number.isFinite(width) && width >= TEXT_BOX_WIDTH_RANGE.minimum && width <= TEXT_BOX_WIDTH_RANGE.maximum;

    return inRange ? width : undefined;
  }

  static isAlign(value: string): value is TextAlign
  {
    return TEXT_ALIGNS.some((align) => align === value);
  }
}
