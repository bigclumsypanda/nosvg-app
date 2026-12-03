import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";

import { BundledFontBytes } from "./BundledFontBytes";

export class RenderFontSettings
{
  static async forMarkup(svg: string): Promise<RenderFontConfig>
  {
    return {
      loadSystemFonts: true,
      bundledFonts: await BundledFontBytes.forMarkup(svg),
      cacheKey: BundledFontBytes.cacheKeyFor(svg),
    };
  }
}
