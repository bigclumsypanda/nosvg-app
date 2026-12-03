import { readImage, readText } from "@tauri-apps/plugin-clipboard-manager";

import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { ClipboardPort } from "@/Application/Ports/Interfaces/ClipboardPort";

export class ClipboardAdapter
{
  static create(): ClipboardPort
  {
    return {
      async readClipboardImage(): Promise<ClipboardImage | null>
      {
        try {
          const image = await readImage();

          try {
            const size = await image.size();
            const rgba = await image.rgba();
            const png = await ClipboardAdapter.encodeRgbaToPng(rgba, size.width, size.height);

            return png === null ? null : { png, width: size.width, height: size.height };
          } finally {
            await image.close().catch(() => undefined);
          }
        } catch {
          return null;
        }
      },

      async readClipboardText(): Promise<string | null>
      {
        try {
          const text = await readText();

          return text.length > 0 ? text : null;
        } catch {
          return null;
        }
      },
    };
  }

  private static async encodeRgbaToPng(rgba: Uint8Array, width: number, height: number): Promise<Uint8Array | null>
  {
    if (width <= 0 || height <= 0 || rgba.length !== width * height * 4) {
      return null;
    }

    const imageData = new ImageData(new Uint8ClampedArray(rgba), width, height);

    if (typeof OffscreenCanvas === "function") {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");

      if (context === null) {
        return null;
      }

      context.putImageData(imageData, 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/png" });

      return new Uint8Array(await blob.arrayBuffer());
    }

    if (typeof document === "undefined") {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");

    if (context === null) {
      return null;
    }

    context.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/png");
    });

    return blob === null ? null : new Uint8Array(await blob.arrayBuffer());
  }
}
