import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_MOTION, WELCOME_TOUR_POP } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";
import type { WelcomeTourShotProps } from "@/Views/Models/App/Interfaces/WelcomeTourShotProps";
import { useTheme } from "@/Views/Providers/Theme/theme-context";

export function WelcomeTourShot({ shot, label }: WelcomeTourShotProps)
{
  const { resolvedTheme } = useTheme();

  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <figure className="relative m-0" style={{ aspectRatio: `${shot.width} / ${shot.height}`, width: `min(100cqw, calc(100cqh * ${shot.width / shot.height}))` }}>
        <img
          alt={label}
          className="size-full rounded-md border bg-background object-cover shadow-sm"
          draggable={false}
          height={shot.height}
          src={`/tour/${shot.image}-${resolvedTheme}.webp`}
          width={shot.width}
        />
        {shot.markers.map((marker, index) => {
          const delay = `${WELCOME_TOUR_MOTION.points + index * WELCOME_TOUR_MOTION.pointStep + 160}ms`;

          return (
            <span
              key={`${marker.x}:${marker.y}`}
              aria-hidden="true"
              className="absolute size-4.5 -translate-x-1/2 -translate-y-1/2 @md/media:size-6 @4xl/media:size-7"
              style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
            >
              <span
                className={cn(
                  "relative flex size-full items-center justify-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground shadow-md ring-2 ring-background @md/media:text-[11px] @4xl/media:text-xs",
                  WELCOME_TOUR_POP,
                )}
                style={{ animationDelay: delay }}
              >
                {index + 1}
              </span>
            </span>
          );
        })}
      </figure>
    </div>
  );
}
