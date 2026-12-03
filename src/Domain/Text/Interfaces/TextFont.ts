import type { TextFontCategory } from "../Types/TextFontCategory";
import type { TextFontWeight } from "../Types/TextFontWeight";

export interface TextFont
{
  readonly id: string;
  readonly family: string;
  readonly label: string;
  readonly category: TextFontCategory;
  readonly faces: Readonly<Partial<Record<TextFontWeight, string>>>;
  readonly license: string;
}
