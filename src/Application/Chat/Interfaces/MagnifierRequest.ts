import type { PicturePoint } from "./PicturePoint";
import type { PictureRegion } from "./PictureRegion";
import type { PictureSize } from "./PictureSize";

export interface MagnifierRequest
{
  readonly region: PictureRegion | null;
  readonly space?: PictureSize;
  readonly grid?: boolean;
  readonly pick?: readonly PicturePoint[];
}
