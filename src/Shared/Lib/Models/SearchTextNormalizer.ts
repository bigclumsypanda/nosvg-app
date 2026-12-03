// Shared with the SQLite filename index. Use toLowerCase, not a locale mapping: tr-TR dotted I would break cross-locale matching.
export class SearchTextNormalizer
{
  static normalize(value: string): string
  {
    return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
  }

  static searchableText(fileName: string, title?: string | null): string
  {
    return SearchTextNormalizer.normalize([fileName, title ?? ""].filter((part) => part.length > 0).join(" "));
  }
}
