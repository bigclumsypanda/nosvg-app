export class MutationFingerprint
{
  static stableStringify(value: unknown): string
  {
    if (value === null || typeof value !== "object") {
      return JSON.stringify(value) ?? "null";
    }

    if (Array.isArray(value)) {
      return `[${value.map((entry) => MutationFingerprint.stableStringify(entry)).join(",")}]`;
    }

    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();

    return `{${keys.map((key) => `${JSON.stringify(key)}:${MutationFingerprint.stableStringify(record[key])}`).join(",")}}`;
  }
}
