export class BinaryPayload
{
  private static readonly BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  static toBytes(value: unknown): Uint8Array | null
  {
    if (value === null || value === undefined) {
      return null;
    }

    if (value instanceof Uint8Array) {
      return value;
    }

    if (Array.isArray(value)) {
      return Uint8Array.from(value as readonly number[]);
    }

    throw new TypeError("expected a byte array from the native layer");
  }

  static toBytesMap(value: unknown): Record<string, Uint8Array>
  {
    if (value === null || value === undefined) {
      return {};
    }

    if (typeof value !== "object") {
      throw new TypeError("expected a byte map from the native layer");
    }

    const result: Record<string, Uint8Array> = {};

    for (const [key, bytes] of Object.entries(value)) {
      result[key] = BinaryPayload.toBytes(bytes) ?? new Uint8Array();
    }

    return result;
  }

  static toArray(bytes: Uint8Array | null): number[] | null
  {
    return bytes === null ? null : Array.from(bytes);
  }

  static toBase64(bytes: Uint8Array): string
  {
    let output = "";

    for (let index = 0; index < bytes.length; index += 3) {
      const first = bytes[index] ?? 0;
      const second = bytes[index + 1] ?? 0;
      const third = bytes[index + 2] ?? 0;
      const triple = (first << 16) | (second << 8) | third;
      const remaining = bytes.length - index;

      output += BinaryPayload.BASE64_ALPHABET.charAt((triple >> 18) & 63);
      output += BinaryPayload.BASE64_ALPHABET.charAt((triple >> 12) & 63);
      output += remaining > 1 ? BinaryPayload.BASE64_ALPHABET.charAt((triple >> 6) & 63) : "=";
      output += remaining > 2 ? BinaryPayload.BASE64_ALPHABET.charAt(triple & 63) : "=";
    }

    return output;
  }

  static fromBase64(payload: string): Uint8Array
  {
    const decoded = atob(payload);
    const bytes = new Uint8Array(decoded.length);

    for (let index = 0; index < decoded.length; index += 1) {
      bytes[index] = decoded.charCodeAt(index);
    }

    return bytes;
  }

  static toArrayMap(map: Readonly<Record<string, Uint8Array>>): Record<string, number[]>
  {
    const result: Record<string, number[]> = {};

    for (const [key, bytes] of Object.entries(map)) {
      result[key] = Array.from(bytes);
    }

    return result;
  }
}
