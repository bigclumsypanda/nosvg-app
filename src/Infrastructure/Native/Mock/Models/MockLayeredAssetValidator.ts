export class MockLayeredAssetValidator
{
  static rejection(path: string, kind: string, bytes: Uint8Array): string | null
  {
    const lower = path.toLowerCase();
    let expectedExtension: string | null;

    if (kind === "psd") {
      expectedExtension = ".psd";
    } else if (kind === "ora") {
      expectedExtension = ".ora";
    } else if (kind === "aseprite") {
      expectedExtension = ".aseprite";
    } else {
      expectedExtension = null;
    }

    if (expectedExtension === null) {
      return "Mock native: unsupported layered asset kind.";
    }

    if (!lower.endsWith(expectedExtension)) {
      return `Mock native: layered ${kind} export requires a ${expectedExtension} file.`;
    }

    if (bytes.byteLength > 64 * 1024 * 1024) {
      return "Mock native: layered export exceeds the native size limit.";
    }

    if (kind === "psd") {
      const valid = bytes.byteLength >= 6 && bytes[0] === 0x38 && bytes[1] === 0x42 && bytes[2] === 0x50 && bytes[3] === 0x53 && bytes[4] === 0x00 && bytes[5] === 0x01;

      return valid ? null : "Mock native: PSD export bytes have an invalid signature.";
    }

    if (kind === "ora") {
      const valid = bytes.byteLength >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04;

      return valid ? null : "Mock native: ORA export bytes have an invalid signature.";
    }

    const valid = bytes.byteLength >= 128 && bytes[4] === 0xE0 && bytes[5] === 0xA5;

    return valid ? null : "Mock native: Aseprite export bytes have an invalid signature.";
  }
}
