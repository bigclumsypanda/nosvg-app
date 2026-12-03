import { DEFAULT_TEXT_FONT_ID, TEXT_FONT_ASSET_PATH, TEXT_FONT_GENERIC_FALLBACK, TEXT_FONT_WEIGHTS, TEXT_FONTS } from "../Config/TextFonts";
import type { TextFont } from "../Interfaces/TextFont";
import type { TextFontWeight } from "../Types/TextFontWeight";

export class TextFontCatalog
{
  static get fonts(): readonly TextFont[]
  {
    return TEXT_FONTS;
  }

  static byId(id: string | undefined): TextFont | undefined
  {
    return TEXT_FONTS.find((font) => font.id === id);
  }

  static familyOf(id: string | undefined): string
  {
    const font = TextFontCatalog.byId(id) ?? TextFontCatalog.byId(DEFAULT_TEXT_FONT_ID);

    if (font === undefined) {
      return "sans-serif";
    }

    return TextFontCatalog.familyStack(font);
  }

  static familyStack(font: TextFont): string
  {
    const generic = TEXT_FONT_GENERIC_FALLBACK[font.category] ?? "sans-serif";

    return `${TextFontCatalog.quoted(font.family)}, ${generic}`;
  }

  static idForFamily(family: string | undefined): string | undefined
  {
    if (family === undefined) {
      return undefined;
    }

    const head = TextFontCatalog.primaryFamily(family);

    if (head.length === 0) {
      return undefined;
    }

    return TEXT_FONTS.find((font) => font.family.toLowerCase() === head)?.id;
  }

  static weightsOf(font: TextFont): readonly TextFontWeight[]
  {
    return TEXT_FONT_WEIGHTS.filter((weight) => font.faces[weight] !== undefined);
  }

  static resolveWeight(font: TextFont | undefined, requested: string | undefined): TextFontWeight
  {
    const available = font === undefined ? TEXT_FONT_WEIGHTS : TextFontCatalog.weightsOf(font);
    const wanted: TextFontWeight = requested === "700" ? "700" : "400";

    return available.includes(wanted) ? wanted : available[0] ?? "400";
  }

  static faceUrl(font: TextFont, weight: TextFontWeight): string | undefined
  {
    const file = font.faces[weight];

    return file === undefined ? undefined : `${TEXT_FONT_ASSET_PATH}/${file}`;
  }

  private static quoted(family: string): string
  {
    return family.includes(" ") ? `'${family}'` : family;
  }

  private static primaryFamily(family: string): string
  {
    return (family.split(",")[0] ?? "").trim().replace(/^['"]|['"]$/g, "").toLowerCase();
  }
}
