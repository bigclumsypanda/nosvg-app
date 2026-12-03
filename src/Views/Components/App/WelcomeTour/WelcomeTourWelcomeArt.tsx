import { Folder, Layers } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_CAR_BUILD, WELCOME_TOUR_CAR_GROUP, WELCOME_TOUR_CAR_LAYERS } from "@/Views/Models/App/Config/WelcomeTourArtConfig";
import { WELCOME_TOUR_POP, WELCOME_TOUR_RISE } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";

import { WelcomeTourCar } from "./WelcomeTourCar";

const CHIP = "rounded-md border bg-card px-2 py-0.5 text-[11px] text-muted-foreground shadow-xs";

export function WelcomeTourWelcomeArt()
{
  const { t } = useTranslation("onboarding");
  const facts = ["factSvg", "factLayers", "factControls", "factTransparent"] as const;

  return (
    <div className="flex flex-col gap-3">
      <p
        className="max-w-[80%] animate-in self-end rounded-xl rounded-br-sm bg-primary px-3 py-2 text-xs leading-snug text-primary-foreground duration-500 ease-out fill-mode-both fade-in slide-in-from-right-6"
        style={{ animationDelay: "250ms" }}
      >
        {t("slides.welcome.art.prompt")}
      </p>
      <div className="grid grid-cols-[8.5rem_1fr] gap-3">
        <div className="flex animate-in flex-col gap-1 rounded-xl border bg-card p-2.5 shadow-sm duration-500 ease-out fill-mode-both fade-in" style={{ animationDelay: "500ms" }}>
          <span className="mb-1 flex items-center gap-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            <Layers aria-hidden="true" className="size-3" />
            {t("slides.welcome.art.layers")}
          </span>
          <span className={cn("flex items-center gap-1.5 text-[11px] font-medium", WELCOME_TOUR_RISE)} style={{ animationDelay: "650ms" }}>
            <Folder aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
            {WELCOME_TOUR_CAR_GROUP}
          </span>
          {WELCOME_TOUR_CAR_LAYERS.map((layer) => (
            <span
              key={layer.part}
              className="flex animate-in items-center gap-1.5 rounded-sm pl-3 text-[11px] duration-500 ease-out fill-mode-both fade-in slide-in-from-left-2"
              style={{ animationDelay: `${WELCOME_TOUR_CAR_BUILD[layer.part]}ms` }}
            >
              <Layers aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
              {layer.name}
            </span>
          ))}
        </div>
        <div className="relative flex animate-in items-center rounded-xl border bg-card p-3 pt-7 shadow-sm duration-500 ease-out fill-mode-both fade-in" style={{ animationDelay: "500ms" }}>
          <span className="absolute top-2 left-3 rounded-sm bg-primary px-1.5 py-px text-[10px] text-primary-foreground">{t("slides.welcome.art.frame")}</span>
          <div className="nosvg-checkerboard w-full rounded-md border p-3">
            <WelcomeTourCar reveal={WELCOME_TOUR_CAR_BUILD} />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-1.5">
        {facts.map((fact, index) => (
          <span key={fact} className={cn(CHIP, WELCOME_TOUR_POP)} style={{ animationDelay: `${2600 + index * 120}ms` }}>
            {t(`slides.welcome.art.${fact}`)}
          </span>
        ))}
      </div>
    </div>
  );
}
