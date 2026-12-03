export class RequestedParentIdNormalizer
{
  static normalize(value: unknown): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim();

    if (trimmed.length === 0 || trimmed === "null" || trimmed === "undefined") {
      return null;
    }

    return trimmed;
  }
}
