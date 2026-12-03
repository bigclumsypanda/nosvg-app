import type { MagnifierSource } from "../Types/MagnifierSource";
import type { MagnifiedPicture } from "./MagnifiedPicture";
import type { MagnifierRequest } from "./MagnifierRequest";

export interface PictureMagnifier
{
  magnify(source: MagnifierSource, request: MagnifierRequest): Promise<MagnifiedPicture>;
}
