export class BrowserPictureScaler
{
  static async fit(blob: Blob, maxSide: number): Promise<Blob>
  {
    if (blob.type === "image/gif" || typeof createImageBitmap !== "function" || typeof document === "undefined") {
      return blob;
    }

    try {
      const bitmap = await createImageBitmap(blob);

      try {
        const scale = maxSide / Math.max(bitmap.width, bitmap.height);

        return scale >= 1 ? blob : await BrowserPictureScaler.encode(bitmap, scale, blob);
      } finally {
        bitmap.close();
      }
    } catch {
      return blob;
    }
  }

  private static encode(bitmap: ImageBitmap, scale: number, original: Blob): Promise<Blob>
  {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");

    if (context === null) {
      return Promise.resolve(original);
    }

    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return new Promise((resolve) => canvas.toBlob((scaled) => resolve(scaled ?? original), "image/webp", 0.9));
  }
}
