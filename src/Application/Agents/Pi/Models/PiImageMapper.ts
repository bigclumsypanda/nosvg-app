import type { ImageContent } from "@earendil-works/pi-ai";

import type { PiImageAttachment } from "../Types/PiImageAttachment";

export class PiImageMapper
{
  static toImageContent(images: readonly PiImageAttachment[]): ImageContent[]
  {
    return images.map((image) => ({
      type: "image",
      data: image.dataBase64,
      mimeType: image.mediaType,
    }));
  }
}
