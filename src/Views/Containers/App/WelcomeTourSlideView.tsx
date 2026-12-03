import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { WelcomeTourArtwork } from "@/Views/Components/App/WelcomeTour/WelcomeTourArtwork";
import { WelcomeTourShot } from "@/Views/Components/App/WelcomeTour/WelcomeTourShot";
import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_MOTION, WELCOME_TOUR_POP, WELCOME_TOUR_RISE } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";
import type { WelcomeTourSlideViewProps } from "@/Views/Models/App/Interfaces/WelcomeTourSlideViewProps";

export function WelcomeTourSlideView({ slide, direction }: WelcomeTourSlideViewProps)
{
  const { t } = useTranslation("onboarding");
  const title = t(`slides.${slide.id}.title`);
  const numbered = slide.media.kind === "screenshot";
  const points = Array.from({ length: slide.points }, (_, index) => t(`slides.${slide.id}.points.p${index + 1}`));

  return (
    <div className="@container/slide h-full">
      <div className="mx-auto flex h-full w-full max-w-[96rem] items-center @xl/slide:px-6 @xl/slide:py-6 @5xl/slide:px-12 @5xl/slide:py-10">
        <div className="grid h-full max-h-[46rem] w-full grid-rows-[minmax(7rem,1fr)_minmax(0,auto)] @xl/slide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @xl/slide:grid-rows-1 @xl/slide:gap-6 @5xl/slide:gap-14">
          <div
            className={cn(
              "@container/media min-h-0 border-b bg-muted/50 p-4 animate-in fade-in zoom-in-95 duration-700 ease-out fill-mode-both @xl/slide:rounded-2xl @xl/slide:border @3xl/slide:p-8 @6xl/slide:p-12",
              direction > 0 ? "slide-in-from-right-10" : "slide-in-from-left-10",
            )}
          >
            {slide.media.kind === "screenshot" ? <WelcomeTourShot label={t("dialog.screenshot", { title })} shot={slide.media} /> : <WelcomeTourArtwork art={slide.media.art} />}
          </div>
          <div className="flex min-h-0 flex-col overflow-y-auto px-6 py-5 @xl/slide:justify-center-safe @xl/slide:px-0">
            <div className="flex max-w-xl flex-col gap-2.5 @5xl/slide:gap-4">
              <p className={cn("text-xs font-medium tracking-wide text-primary uppercase @5xl/slide:text-sm", WELCOME_TOUR_RISE)} style={{ animationDelay: `${WELCOME_TOUR_MOTION.eyebrow}ms` }}>
                {t(`slides.${slide.id}.eyebrow`)}
              </p>
              <h3
                className={cn("text-lg font-semibold tracking-tight text-balance @3xl/slide:text-2xl @5xl/slide:text-3xl @7xl/slide:text-4xl", WELCOME_TOUR_RISE)}
                style={{ animationDelay: `${WELCOME_TOUR_MOTION.title}ms` }}
              >
                {title}
              </h3>
              <p className={cn("text-sm leading-relaxed text-muted-foreground @5xl/slide:text-base @7xl/slide:text-lg", WELCOME_TOUR_RISE)} style={{ animationDelay: `${WELCOME_TOUR_MOTION.body}ms` }}>
                {t(`slides.${slide.id}.body`)}
              </p>
              {points.length > 0 && (
                <ol className="mt-1 flex flex-col gap-2 @5xl/slide:mt-2 @5xl/slide:gap-3">
                  {points.map((point, index) => (
                    <li
                      key={point}
                      className={cn("flex items-start gap-2.5 text-sm leading-snug @5xl/slide:text-base @7xl/slide:text-lg", WELCOME_TOUR_RISE)}
                      style={{ animationDelay: `${WELCOME_TOUR_MOTION.points + index * WELCOME_TOUR_MOTION.pointStep}ms` }}
                    >
                      {numbered && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground @5xl/slide:size-6 @5xl/slide:text-xs",
                            WELCOME_TOUR_POP,
                          )}
                          style={{ animationDelay: `${WELCOME_TOUR_MOTION.points + index * WELCOME_TOUR_MOTION.pointStep + 120}ms` }}
                        >
                          {index + 1}
                        </span>
                      )}
                      {!numbered && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary @5xl/slide:size-5" />}
                      <span>{point}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
