import { AtSign, Bot, Eye, Paperclip, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_POP, WELCOME_TOUR_RISE } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";

const CHIP = "inline-flex items-center gap-1 rounded-md border bg-muted/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground";

export function WelcomeTourAssistantArt()
{
  const { t } = useTranslation("onboarding");

  return (
    <div className="flex animate-in flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm duration-500 ease-out fill-mode-both fade-in zoom-in-95" style={{ animationDelay: "150ms" }}>
      <p
        className="max-w-[85%] animate-in self-end rounded-xl rounded-br-sm bg-primary px-3 py-2 text-xs leading-snug text-primary-foreground duration-500 ease-out fill-mode-both fade-in slide-in-from-right-6"
        style={{ animationDelay: "450ms" }}
      >
        {t("slides.assistant.art.user")}
      </p>
      <div className="flex gap-2">
        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground", WELCOME_TOUR_POP)} style={{ animationDelay: "850ms" }}>
          <Bot aria-hidden="true" className="size-3.5" />
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            <span className={cn(CHIP, WELCOME_TOUR_POP)} style={{ animationDelay: "1000ms" }}>
              <Wrench aria-hidden="true" className="size-3" />
              {t("slides.assistant.art.toolCreate")}
            </span>
            <span className={cn(CHIP, WELCOME_TOUR_POP)} style={{ animationDelay: "1250ms" }}>
              <Eye aria-hidden="true" className="size-3" />
              {t("slides.assistant.art.toolRender")}
            </span>
          </div>
          <p className={cn("text-xs leading-snug", WELCOME_TOUR_RISE)} style={{ animationDelay: "1550ms" }}>{t("slides.assistant.art.reply")}</p>
        </div>
      </div>
      <div className={cn("flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs text-muted-foreground", WELCOME_TOUR_RISE)} style={{ animationDelay: "1850ms" }}>
        <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{t("slides.assistant.art.composer")}</span>
        <AtSign aria-hidden="true" className="size-3.5 shrink-0" />
      </div>
    </div>
  );
}
