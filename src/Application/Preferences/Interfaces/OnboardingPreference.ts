export interface OnboardingPreference
{
  readonly welcomeTour: number;
  // Written by 0.2.x; still read so stored values validate.
  readonly firstRunSetup?: boolean;
}
