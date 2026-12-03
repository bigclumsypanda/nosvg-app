import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";

import type { EncodedRasterImage } from "../Interfaces/EncodedRasterImage";
import type { RasterImportImage } from "../Interfaces/RasterImportImage";

export class RasterLayerSvgBuilder
{
  static build(image: RasterImportImage): string
  {
    return RasterLayerSvgBuilder.buildEncoded({ mediaType: image.mediaType, dataBase64: DocumentReadEncoding.encodeBase64(image.bytes), width: image.width, height: image.height });
  }

  static buildEncoded(image: EncodedRasterImage): string
  {
    const href = `data:${image.mediaType};base64,${image.dataBase64}`;
    const { width, height } = image;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
      + `<image href="${href}" x="0" y="0" width="${width}" height="${height}"/></svg>`;
  }
}
