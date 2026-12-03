import { ArrowLeft, ArrowRight } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/Views/Components/Ui/dialog";
import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_SLIDES } from "@/Views/Models/App/Config/WelcomeTourConfig";
import { WELCOME_TOUR_MOTION } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";
import type { WelcomeTourDialogProps } from "@/Views/Models/App/Interfaces/WelcomeTourDialogProps";

import { WelcomeTourSlideView } from "./WelcomeTourSlideView";

export function WelcomeTourDialog({ open, onClose }: WelcomeTourDialogProps)
{
  const { t } = useTranslation("onboarding");
  const [index, setIndex] = useState(0);
  const [screen, setScreen] = useState({ index: 0, direction: 1 });
  const next = useRef<HTMLButtonElement>(null);
  const total = WELCOME_TOUR_SLIDES.length;
  const first = index === 0;
  const last = index === total - 1;
  const leaving = index !== screen.index;
  const travel = Math.sign(index - screen.index);
  const slide = WELCOME_TOUR_SLIDES[screen.index];

  useEffect(() => {
    if (index === screen.index) {
      return;
    }

    const arrive = (): void => setScreen({ index, direction: Math.sign(index - screen.index) });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      arrive();

      return;
    }

    const timer = window.setTimeout(arrive, WELCOME_TOUR_MOTION.leave);

    return () => window.clearTimeout(timer);
  }, [index, screen.index]);

  const go = (target: number): void => {
    setIndex(Math.min(total - 1, Math.max(0, target)));
  };

  const forward = (): void => {
    if (last) {
      onClose();
    } else {
      go(index + 1);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    event.stopPropagation();

    if (event.defaultPrevented || event.target instanceof HTMLInputElement) {
      return;
    }

    if (event.key === "ArrowRight" && !last) {
      event.preventDefault();
      go(index + 1);
    } else if (event.key === "ArrowLeft" && !first) {
      event.preventDefault();
      go(index - 1);
    }
  };

  return (
    <Dialog modal={false} open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        aria-modal={false}
        className="inset-x-0 top-12 bottom-0 flex h-auto w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 border-t p-0 shadow-none duration-300 sm:max-w-none in-[.windowed]:rounded-b-[12px] data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100"
        data-testid="welcome-tour"
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          next.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t("dialog.title")}</DialogTitle>
        <DialogDescription className="sr-only">{t("dialog.description")}</DialogDescription>
        {slide !== undefined && (
          <div
            key={slide.id}
            aria-label={t("dialog.step", { current: screen.index + 1, total })}
            aria-roledescription={t("dialog.stepRole")}
            className={cn(
              "min-h-0 flex-1",
              leaving && "animate-out fade-out duration-200 ease-in fill-mode-forwards",
              leaving && travel > 0 && "slide-out-to-left-8",
              leaving && travel < 0 && "slide-out-to-right-8",
            )}
            data-testid={`welcome-tour-slide-${slide.id}`}
            role="group"
          >
            <WelcomeTourSlideView direction={screen.direction} slide={slide} />
          </div>
        )}
        <footer className="mx-auto grid w-full max-w-[96rem] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-2 pb-4 sm:px-6 xl:px-12">
          <span aria-live="polite" className="text-xs text-muted-foreground tabular-nums">{t("dialog.step", { current: index + 1, total })}</span>
          <div className="flex items-center justify-center gap-1" role="group" aria-label={t("dialog.steps")}>
            {WELCOME_TOUR_SLIDES.map((step, position) => (
              <Button
                key={step.id}
                aria-current={position === index ? "step" : undefined}
                aria-label={t("dialog.goTo", { index: position + 1, title: t(`slides.${step.id}.title`) })}
                className="group/dot h-6 w-auto px-1 hover:bg-transparent dark:hover:bg-transparent"
                variant="ghost"
                onClick={() => go(position)}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30 transition-all duration-300 group-hover/dot:bg-muted-foreground/60 group-aria-[current=step]/dot:w-5 group-aria-[current=step]/dot:bg-primary" />
              </Button>
            ))}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button className={cn("text-muted-foreground", last && "hidden")} data-testid="welcome-tour-skip" variant="ghost" onClick={onClose}>
              {t("dialog.skip")}
            </Button>
            <Button className={cn(first && "hidden")} data-testid="welcome-tour-back" variant="outline" onClick={() => go(index - 1)}>
              <ArrowLeft aria-hidden="true" />
              {t("dialog.back")}
            </Button>
            <Button ref={next} data-testid="welcome-tour-next" onClick={forward}>
              {!last && t("dialog.next")}
              {last && t("dialog.finish")}
              {!last && <ArrowRight aria-hidden="true" />}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
