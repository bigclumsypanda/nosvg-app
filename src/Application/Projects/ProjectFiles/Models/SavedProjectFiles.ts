export class SavedProjectFiles
{
  static missing(result: { readonly missingFiles?: readonly string[] }): { readonly missingFiles?: readonly string[] }
  {
    const missing = result.missingFiles ?? [];

    if (missing.length === 0) {
      return {};
    }

    console.warn("[nosvg] project saved without the bytes of files:", missing.join(", "));

    return { missingFiles: missing };
  }
}
