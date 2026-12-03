import { WELCOME_TOUR_ART_PALETTE as PALETTE } from "@/Views/Models/App/Config/WelcomeTourArtPalette";

export function WelcomeTourCone()
{
  return (
    <svg aria-hidden="true" className="block h-auto w-full" viewBox="0 0 40 40">
      <rect fill={PALETTE.coneBase} height="5" rx="2" width="32" x="4" y="31" />
      <path d="M20 4 L31 32 H9 Z" fill={PALETTE.cone} />
      <path d="M15.6 15 H24.4 L26 19 H14 Z" fill={PALETTE.coneStripe} />
      <path d="M12.4 23 H27.6 L29.2 27 H10.8 Z" fill={PALETTE.coneStripe} />
    </svg>
  );
}
