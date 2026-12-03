import { i18n } from "@/Views/Translations";

export class MissingTranslationGuard
{
  private static missing: string[] = [];

  static install(): void
  {
    i18n.on("missingKey", (_languages: readonly string[], namespace: string, key: string) => {
      MissingTranslationGuard.missing.push(`${namespace}:${key}`);
    });
  }

  static acknowledge(): readonly string[]
  {
    const acknowledged = MissingTranslationGuard.missing;
    MissingTranslationGuard.missing = [];

    return acknowledged;
  }

  static assertNoneMissing(): void
  {
    const missing = MissingTranslationGuard.acknowledge();

    if (missing.length > 0) {
      throw new Error(`Rendered translation keys missing from the English resources: ${[...new Set(missing)].join(", ")}`);
    }
  }
}
