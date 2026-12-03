import { Bot, FileImage, LifeBuoy, Redo2, Undo2, User } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_READY_FRAMES } from "@/Views/Models/App/Config/WelcomeTourArtConfig";
import { WELCOME_TOUR_ART_PALETTE } from "@/Views/Models/App/Config/WelcomeTourArtPalette";
import { WELCOME_TOUR_POP, WELCOME_TOUR_RISE } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";

import { WelcomeTourCar } from "./WelcomeTourCar";
import { WelcomeTourCone } from "./WelcomeTourCone";

const HISTORY = [
  { key: "drew", icon: Bot },
  { key: "recolor", icon: User },
  { key: "cone", icon: Bot },
] as const;

export function WelcomeTourReadyArt()
{
  const { t } = useTranslation("onboarding");

  const sprites = [
    <WelcomeTourCar key="race" />,
    <WelcomeTourCar key="traffic" body={WELCOME_TOUR_ART_PALETTE.trafficBody} number="12" spoiler={false} stripes={false} />,
    <WelcomeTourCone key="cone" />,
  ];

  return (
    <div className="flex animate-in flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm duration-500 ease-out fill-mode-both fade-in zoom-in-95" style={{ animationDelay: "150ms" }}>
      <div className="flex items-center gap-3">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary", WELCOME_TOUR_POP)} style={{ animationDelay: "300ms" }}>
          <FileImage aria-hidden="true" className="size-4.5" />
        </span>
        <span className={cn("flex min-w-0 flex-col", WELCOME_TOUR_RISE)} style={{ animationDelay: "380ms" }}>
          <span className="truncate text-sm font-semibold">{t("slides.ready.art.file")}</span>
          <span className="text-[11px] text-muted-foreground">{t("slides.ready.art.summary")}</span>
        </span>
        <span className={cn("ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground", WELCOME_TOUR_RISE)} style={{ animationDelay: "460ms" }}>
          <span className="size-1.5 rounded-full bg-current" />
          {t("slides.ready.art.saved")}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_1fr_0.55fr] items-end gap-3 rounded-lg border bg-muted/50 p-3">
        {WELCOME_TOUR_READY_FRAMES.map((frame, index) => (
          <div key={frame} className={cn("flex min-w-0 flex-col gap-1", WELCOME_TOUR_POP)} style={{ animationDelay: `${600 + index * 220}ms` }}>
            <span className={cn("self-start truncate rounded-sm px-1.5 py-px text-[10px]", index === 0 ? "bg-primary text-primary-foreground" : "bg-foreground/80 text-background")}>{frame}</span>
            <span className={cn("nosvg-checkerboard rounded-sm border p-1.5", index === 0 && "border-primary")}>{sprites[index]}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <div className={cn("flex items-center gap-2", WELCOME_TOUR_RISE)} style={{ animationDelay: "1300ms" }}>
          <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{t("slides.ready.art.history")}</span>
          <span className="ml-auto flex items-center gap-1 text-muted-foreground">
            <Undo2 aria-hidden="true" className="size-3.5" />
            <Redo2 aria-hidden="true" className="size-3.5 opacity-40" />
          </span>
        </div>
        {HISTORY.map(({ key, icon: Icon }, index) => (
          <div
            key={key}
            className={cn("flex items-center gap-2 rounded-md px-1.5 py-1 text-[11px]", index === HISTORY.length - 1 && "bg-muted", WELCOME_TOUR_RISE)}
            style={{ animationDelay: `${1450 + index * 160}ms` }}
          >
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Icon aria-hidden="true" className="size-3" />
            </span>
            <span className="min-w-0 flex-1 truncate">{t(`slides.ready.art.steps.${key}`)}</span>
            <span className="text-[10px] text-muted-foreground">{t(Icon === Bot ? "slides.ready.art.agent" : "slides.ready.art.you")}</span>
          </div>
        ))}
      </div>
      <span className={cn("flex items-center gap-1.5 self-start rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground", WELCOME_TOUR_POP)} style={{ animationDelay: "2050ms" }}>
        <LifeBuoy aria-hidden="true" className="size-3" />
        {t("slides.ready.art.recovery")}
      </span>
    </div>
  );
}
