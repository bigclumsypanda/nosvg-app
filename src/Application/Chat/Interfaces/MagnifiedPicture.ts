import type { MagnifierGrid } from "./MagnifierGrid";
import type { PickedColor } from "./PickedColor";
import type { PictureColor } from "./PictureColor";
import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifiedPicture
{
  readonly mediaType: string;
  readonly dataBase64: string;
  readonly region: PictureRegion;
  readonly picture: PictureSize;
  readonly shown: PictureSize;
  readonly zoom: number;
  readonly colors: readonly PictureColor[];
  readonly transparent: number;
  readonly picked: readonly PickedColor[];
  readonly grid: MagnifierGrid | null;
}
