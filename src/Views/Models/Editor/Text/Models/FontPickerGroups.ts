import type { TextFont } from "@/Domain/Text/Interfaces/TextFont";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";
import type { TextFontCategory } from "@/Domain/Text/Types/TextFontCategory";

import { CATEGORY_ORDER } from "../Config/FontPickerGroupsConfig";

export class FontPickerGroups
{
  static build(): readonly { readonly category: TextFontCategory; readonly fonts: readonly TextFont[] }[]
  {
    return CATEGORY_ORDER
      .map((category) => ({ category, fonts: TextFontCatalog.fonts.filter((font) => font.category === category) }))
      .filter((group) => group.fonts.length > 0);
  }
}
