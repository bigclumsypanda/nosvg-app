import type { WelcomeTourMarker } from "./WelcomeTourMarker";

export interface WelcomeTourScreenshot
{
  readonly kind: "screenshot";
  readonly image: string;
  readonly width: number;
  readonly height: number;
  readonly markers: readonly WelcomeTourMarker[];
}
