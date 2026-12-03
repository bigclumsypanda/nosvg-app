import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "../Config/ReferenceImageDefaults";
import type { ReferenceImageDecoder } from "../Interfaces/ReferenceImageDecoder";
import type { ReferenceImageDerivatives } from "../Interfaces/ReferenceImageDerivatives";
import type { SupportedReferenceImageKind } from "../Types/SupportedReferenceImageKind";
import { ReferenceImageDecodeError } from "./ReferenceImageDecodeError";

// Canvas re-encoding strips EXIF/GPS and other metadata; derivatives never carry the original APP segments.
export class BrowserReferenceImageDecoder implements ReferenceImageDecoder
{
  async decode(input: {
    readonly bytes: Uint8Array;
    readonly kind: SupportedReferenceImageKind;
    readonly mediaType: string;
  }): Promise<ReferenceImageDerivatives>
  {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
      throw new ReferenceImageDecodeError("image decoding is unavailable in this environment");
    }

    // Copy only the view's bytes: input.bytes.buffer.slice(0) copies the whole underlying buffer and corrupts subarray views.
    const blob = new Blob([input.bytes.slice().buffer], { type: input.mediaType });
    let bitmap: ImageBitmap;

    try {
      bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    } catch {
      throw new ReferenceImageDecodeError();
    }

    try {
      return {
        width: bitmap.width,
        height: bitmap.height,
        thumbnailDataUrl: this.renderBoundedDataUrl(bitmap, 320, 0.7),
        modelDataUrl: this.renderBoundedModelInput(bitmap),
      };
    } finally {
      bitmap.close();
    }
  }

  private renderBoundedDataUrl(bitmap: ImageBitmap, maxDimension: number, quality: number): string | null
  {
    try {
      const scale = Math.min(1, maxDimension / Math.max(1, Math.max(bitmap.width, bitmap.height)));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");

      if (context === null) {
        return null;
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);

      return dataUrl.startsWith("data:image/jpeg") ? dataUrl : null;
    } catch {
      return null;
    }
  }

  private renderBoundedModelInput(bitmap: ImageBitmap): string | null
  {
    let maxDimension = DEFAULT_REFERENCE_IMAGE_LIMITS.modelMaxDimension;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const quality = [0.85, 0.7, 0.55, 0.4][attempt] ?? 0.4;
      const dataUrl = this.renderBoundedDataUrl(bitmap, maxDimension, quality);

      if (dataUrl === null) {
        return null;
      }

      if (dataUrl.length <= DEFAULT_REFERENCE_IMAGE_LIMITS.modelMaxDataUrlChars) {
        return dataUrl;
      }

      if (attempt === 1) {
        maxDimension = 960;
      }
    }

    return this.renderBoundedDataUrl(bitmap, 640, 0.4);
  }
}
