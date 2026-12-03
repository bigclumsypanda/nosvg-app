import type { ReferenceImageSignatureKind } from "../Types/ReferenceImageSignatureKind";

export class ImageSignatureDetector
{
  private static readonly PNG_SIGNATURE: readonly number[] = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  ];

  private static readonly JPEG_SIGNATURE: readonly number[] = [0xff, 0xd8, 0xff];
  private static readonly GIF87_SIGNATURE: readonly number[] = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61];
  private static readonly GIF89_SIGNATURE: readonly number[] = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
  private static readonly RIFF_SIGNATURE: readonly number[] = [0x52, 0x49, 0x46, 0x46];
  private static readonly WEBP_SIGNATURE: readonly number[] = [0x57, 0x45, 0x42, 0x50];

  static detect(bytes: Uint8Array): ReferenceImageSignatureKind
  {
    if (ImageSignatureDetector.matchesAt(bytes, 0, ImageSignatureDetector.PNG_SIGNATURE)) {
      return "png";
    }

    if (ImageSignatureDetector.matchesAt(bytes, 0, ImageSignatureDetector.JPEG_SIGNATURE)) {
      return "jpeg";
    }

    if (ImageSignatureDetector.isGif(bytes)) {
      return "gif";
    }

    if (ImageSignatureDetector.isWebp(bytes)) {
      return "webp";
    }

    if (ImageSignatureDetector.looksLikeSvg(bytes)) {
      return "svg";
    }

    return "unknown";
  }

  private static isGif(bytes: Uint8Array): boolean
  {
    const is87 = ImageSignatureDetector.matchesAt(bytes, 0, ImageSignatureDetector.GIF87_SIGNATURE);
    const is89 = ImageSignatureDetector.matchesAt(bytes, 0, ImageSignatureDetector.GIF89_SIGNATURE);

    return is87 || is89;
  }

  private static isWebp(bytes: Uint8Array): boolean
  {
    const hasRiff = ImageSignatureDetector.matchesAt(bytes, 0, ImageSignatureDetector.RIFF_SIGNATURE);
    const hasWebp = ImageSignatureDetector.matchesAt(bytes, 8, ImageSignatureDetector.WEBP_SIGNATURE);

    return hasRiff && hasWebp;
  }

  private static matchesAt(bytes: Uint8Array, offset: number, signature: readonly number[]): boolean
  {
    if (bytes.length < offset + signature.length) {
      return false;
    }

    return signature.every((byte, index) => bytes[index + offset] === byte);
  }

  private static looksLikeSvg(bytes: Uint8Array): boolean
  {
    const head = bytes.slice(0, 1024);
    let text = "";

    for (let index = 0; index < head.length; index += 1) {
      const byte = head[index];

      if (byte === undefined || byte > 0x7f) {
        return false;
      }

      text += String.fromCharCode(byte);
    }

    const trimmed = text.replace(/^\uFEFF/, "").trimStart();

    if (!trimmed.startsWith("<")) {
      return false;
    }

    const lower = trimmed.slice(0, 256).toLowerCase();
    const svgRoot = lower.startsWith("<svg") || lower.startsWith("<!doctype svg");
    const svgInsideXml = lower.startsWith("<?xml") && text.toLowerCase().includes("<svg");

    return svgRoot || svgInsideXml;
  }
}
