import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifierPlan
{
  readonly crop: PictureRegion;
  readonly output: PictureSize;
  readonly crisp: boolean;
  readonly region: PictureRegion;
  readonly zoom: number;
}
