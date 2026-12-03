import { useId } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_ART_PALETTE as PALETTE } from "@/Views/Models/App/Config/WelcomeTourArtPalette";
import type { WelcomeTourCarProps } from "@/Views/Models/App/Interfaces/WelcomeTourCarProps";
import type { WelcomeTourCarPart } from "@/Views/Models/App/Types/WelcomeTourCarPart";

const BODY = "M34 18 H148 C176 18 192 30 194 50 C192 70 176 82 148 82 H34 C20 82 12 74 12 62 V38 C12 26 20 18 34 18 Z";

export function WelcomeTourCar({ body = PALETTE.body, stripes = true, spoiler = true, tint = 0.92, number = "07", upright = false, reveal = {}, className }: WelcomeTourCarProps)
{
  const clip = useId();

  const part = (name: WelcomeTourCarPart): { className?: string; style?: { animationDelay: string } } => {
    const delay = reveal[name];

    return delay === undefined ? {} : { className: "animate-in fade-in duration-500 ease-out fill-mode-both", style: { animationDelay: `${delay}ms` } };
  };

  return (
    <svg aria-hidden="true" className={cn("block h-auto w-full", className)} viewBox={upright ? "0 0 100 200" : "0 0 200 100"}>
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <g transform={upright ? "translate(0 200) rotate(-90)" : undefined}>
        <g {...part("wheels")} fill={PALETTE.tire}>
          <rect height="12" rx="3" width="30" x="38" y="10" />
          <rect height="12" rx="3" width="30" x="38" y="78" />
          <rect height="12" rx="3" width="30" x="134" y="10" />
          <rect height="12" rx="3" width="30" x="134" y="78" />
        </g>
        <g {...part("body")}>
          <path d={BODY} fill={body} />
          <rect fill={PALETTE.tire} height="40" opacity="0.14" rx="6" width="40" x="68" y="30" />
        </g>
        {stripes && (
          <g {...part("stripes")} clipPath={`url(#${clip})`} fill={PALETTE.stripe}>
            <rect height="5" width="190" x="8" y="42.5" />
            <rect height="5" width="190" x="8" y="52.5" />
          </g>
        )}
        <g {...part("glass")} fill={PALETTE.glass} opacity={tint}>
          <path d="M120 28 C128 34 132 42 132 50 C132 58 128 66 120 72 L108 68 C111 62 112 56 112 50 C112 44 111 38 108 32 Z" />
          <path d="M60 30 L70 33 C68 38 67 44 67 50 C67 56 68 62 70 67 L60 70 C57 64 56 57 56 50 C56 43 57 36 60 30 Z" />
        </g>
        <g {...part("number")}>
          <circle cx="89" cy="50" fill={PALETTE.plate} r="10" />
          <text fill={PALETTE.plateText} fontSize="10" fontWeight="700" textAnchor="middle" x="89" y="53.5">{number}</text>
        </g>
        <g {...part("lights")}>
          <ellipse cx="188" cy="34" fill={PALETTE.light} rx="2.5" ry="5" />
          <ellipse cx="188" cy="66" fill={PALETTE.light} rx="2.5" ry="5" />
          <rect fill={PALETTE.tailLight} height="10" rx="1.5" width="3" x="12" y="26" />
          <rect fill={PALETTE.tailLight} height="10" rx="1.5" width="3" x="12" y="64" />
        </g>
        {spoiler && (
          <g {...part("spoiler")} fill={PALETTE.spoiler}>
            <rect height="4" width="8" x="10" y="33" />
            <rect height="4" width="8" x="10" y="63" />
            <rect height="62" rx="2" width="8" x="3" y="19" />
          </g>
        )}
      </g>
    </svg>
  );
}
