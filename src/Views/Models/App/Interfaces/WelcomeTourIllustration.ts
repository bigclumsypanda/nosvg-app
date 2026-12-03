import type { WelcomeTourArt } from "../Types/WelcomeTourArt";

export interface WelcomeTourIllustration
{
  readonly kind: "art";
  readonly art: WelcomeTourArt;
}
