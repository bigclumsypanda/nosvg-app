import type { WelcomeTourSlideId } from "../Types/WelcomeTourSlideId";
import type { WelcomeTourIllustration } from "./WelcomeTourIllustration";
import type { WelcomeTourScreenshot } from "./WelcomeTourScreenshot";

export interface WelcomeTourSlide
{
  readonly id: WelcomeTourSlideId;
  readonly media: WelcomeTourScreenshot | WelcomeTourIllustration;
  readonly points: number;
}
