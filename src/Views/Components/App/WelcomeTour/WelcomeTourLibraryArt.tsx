import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_LIBRARY_TILES } from "@/Views/Models/App/Config/WelcomeTourArtConfig";
import { WELCOME_TOUR_POP } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";

export function WelcomeTourLibraryArt()
{
  const { t } = useTranslation("onboarding");

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {WELCOME_TOUR_LIBRARY_TILES.map(({ key, icon: Icon, tone }, index) => (
        <div
          key={key}
          className="flex animate-in items-center gap-3 rounded-xl border bg-card p-3 shadow-sm duration-500 ease-out fill-mode-both fade-in zoom-in-90 slide-in-from-bottom-4"
          style={{ animationDelay: `${250 + index * 160}ms` }}
        >
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone, WELCOME_TOUR_POP)} style={{ animationDelay: `${430 + index * 160}ms` }}>
            <Icon aria-hidden="true" className="size-4.5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-medium">{t(`slides.library.art.${key}`)}</span>
            <span className="text-[11px] leading-snug text-muted-foreground">{t(`slides.library.art.${key}Hint`)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
