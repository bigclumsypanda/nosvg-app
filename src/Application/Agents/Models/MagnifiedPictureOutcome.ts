import { PICTURE_MAGNIFIER } from "@/Application/Chat/Config/PictureMagnifierConfig";
import type { MagnifiedPicture } from "@/Application/Chat/Interfaces/MagnifiedPicture";

import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class MagnifiedPictureOutcome
{
  static create(name: string, details: Record<string, unknown>, magnified: MagnifiedPicture): NoSvgToolOutcome
  {
    const { region, picture, shown, zoom, colors, transparent, picked, grid } = magnified;
    const image = { mediaType: magnified.mediaType, dataBase64: magnified.dataBase64 };
    const closer = zoom < PICTURE_MAGNIFIER.maxZoom ? "; a smaller region looks closer" : "";

    return {
      ok: true,
      summary: `${name}: region x ${region.x}, y ${region.y}, ${region.width}×${region.height} of ${picture.width}×${picture.height}, shown at ${zoom}×${closer}`,
      data: {
        ...details,
        width: picture.width,
        height: picture.height,
        region,
        shown,
        zoom,
        colors,
        ...(transparent > 0 ? { transparent } : {}),
        ...(picked.length > 0 ? { picked } : {}),
        ...(grid === null ? {} : {
          grid: {
            step: grid.step,
            reading: `Ruler numbers are the picture's coordinates, as region and pick take them; the picture starts at image pixel (${grid.offset.x}, ${grid.offset.y}).`,
          },
        }),
        image,
      },
    };
  }
}
