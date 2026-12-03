import { CyrillicTransliterator } from "@/Shared/Language/Models/CyrillicTransliterator";

export class MutationIdSlug
{
  static slug(name: string): string
  {
    const base = CyrillicTransliterator.transliterate(name.toLowerCase())
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/, "");

    return /^[a-z0-9]/.test(base) ? base : "layer";
  }
}
