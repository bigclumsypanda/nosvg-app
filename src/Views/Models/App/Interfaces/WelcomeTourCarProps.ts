import type { WelcomeTourCarPart } from "../Types/WelcomeTourCarPart";

export interface WelcomeTourCarProps
{
  readonly body?: string;
  readonly stripes?: boolean;
  readonly spoiler?: boolean;
  readonly tint?: number;
  readonly number?: string;
  readonly upright?: boolean;
  readonly reveal?: Partial<Readonly<Record<WelcomeTourCarPart, number>>>;
  readonly className?: string;
}
