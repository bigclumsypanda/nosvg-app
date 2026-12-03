export class CanonicalJson
{
  static stringify(value: unknown): string
  {
    return JSON.stringify(CanonicalJson.sort(value));
  }

  static parse(text: string): unknown
  {
    return JSON.parse(text) as unknown;
  }

  private static sort(value: unknown): unknown
  {
    if (Array.isArray(value)) {
      return value.map((entry) => CanonicalJson.sort(entry));
    }

    if (value !== null && typeof value === "object" && !(value instanceof Uint8Array)) {
      const sorted: Record<string, unknown> = {};

      for (const key of Object.keys(value).sort()) {
        sorted[key] = CanonicalJson.sort((value as Record<string, unknown>)[key]);
      }

      return sorted;
    }

    return value;
  }
}
