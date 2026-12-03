export class ExportBackgroundColor
{
  static isValid(value: unknown): value is string
  {
    if (typeof value !== "string") {
      return false;
    }

    const hex = value.startsWith("#") ? value.slice(1) : null;

    if (hex === null || (hex.length !== 6 && hex.length !== 8)) {
      return false;
    }

    return /^[0-9a-fA-F]+$/.test(hex);
  }
}
