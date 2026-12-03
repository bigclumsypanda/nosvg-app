import type { PictureTranscoder } from "../Interfaces/PictureTranscoder";

export class BrowserPictureTranscoder implements PictureTranscoder
{
  async toPng(bytes: Uint8Array): Promise<Uint8Array>
  {
    const bitmap = await createImageBitmap(new Blob([bytes.slice()]));

    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");

      if (context === null) {
        throw new Error("no 2D canvas to convert the picture with");
      }

      context.drawImage(bitmap, 0, 0);

      return new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
    } finally {
      bitmap.close();
    }
  }
}
