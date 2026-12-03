import type { TextFont } from "@/Domain/Text/Interfaces/TextFont";
import { TextFontCatalog } from "@/Domain/Text/Models/TextFontCatalog";

export class BundledFontBytes
{
  private static readonly cache = new Map<string, Promise<Uint8Array | null>>();

  static async forMarkup(svg: string): Promise<readonly Uint8Array[]>
  {
    const used = TextFontCatalog.fonts.filter((font) => BundledFontBytes.mentions(svg, font));

    const urls = used.flatMap((font) => TextFontCatalog.weightsOf(font).map((weight) => TextFontCatalog.faceUrl(font, weight)))
      .filter((url): url is string => url !== undefined);

    const loaded = await Promise.all(urls.map((url) => BundledFontBytes.load(url)));

    return loaded.filter((bytes): bytes is Uint8Array => bytes !== null);
  }

  static cacheKeyFor(svg: string): string
  {
    const used = TextFontCatalog.fonts.filter((font) => BundledFontBytes.mentions(svg, font)).map((font) => font.id);

    return `bundled:${used.join("+")}`;
  }

  private static mentions(svg: string, font: TextFont): boolean
  {
    return svg.includes(font.family);
  }

  static load(url: string): Promise<Uint8Array | null>
  {
    const cached = BundledFontBytes.cache.get(url);

    if (cached !== undefined) {
      return cached;
    }

    const pending = BundledFontBytes.read(url);
    BundledFontBytes.cache.set(url, pending);

    return pending;
  }

  private static async read(url: string): Promise<Uint8Array | null>
  {
    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      console.warn("[nosvg] bundled font unavailable for rendering:", url, error);

      return null;
    }
  }
}
