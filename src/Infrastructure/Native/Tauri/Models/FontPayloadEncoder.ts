import { BinaryPayload } from "./BinaryPayload";

export class FontPayloadEncoder
{
  private static readonly encoded = new WeakMap<Uint8Array, string>();

  static encode(fonts: readonly Uint8Array[]): string[]
  {
    return fonts.map((font) => FontPayloadEncoder.encodeOne(font));
  }

  private static encodeOne(font: Uint8Array): string
  {
    const cached = FontPayloadEncoder.encoded.get(font);

    if (cached !== undefined) {
      return cached;
    }

    const payload = BinaryPayload.toBase64(font);
    FontPayloadEncoder.encoded.set(font, payload);

    return payload;
  }
}
