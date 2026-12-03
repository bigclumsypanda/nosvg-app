import { TEXT_FONTS } from "@/Domain/Text/Config/TextFonts";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

export const TEXT_FONT_INSTRUCTION_LIST = TEXT_FONTS
  .map((font) => `  - ${font.label} (${font.category}): font-family="${TextFontCatalog.familyStack(font)}"`)
  .join("\n");
