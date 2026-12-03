import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/Views/Components/Ui/popover";
import { AppUpdateStatusCard } from "@/Views/Components/Updates/AppUpdateStatusCard";
import { useAppUpdateActions } from "@/Views/Hooks/App/useAppUpdateActions";
import { cn } from "@/Views/Lib/Cn/cn";
import { AppUpdateStatusPresenter } from "@/Views/Models/Updates/AppUpdateStatusPresenter";
import { APP_UPDATE_TONE_ICONS } from "@/Views/Models/Updates/Config/AppUpdateToneIcons";
import type { AppUpdateIndicatorProps } from "@/Views/Models/Updates/Interfaces/AppUpdateIndicatorProps";
import type { AppUpdateAction } from "@/Views/Models/Updates/Types/AppUpdateAction";
import { useAppUpdateSnapshot } from "@/Views/Providers/Updates/app-updates-context";

export function AppUpdateIndicator({ browser, className }: AppUpdateIndicatorProps)
{
  const { t } = useTranslation("app");
  const snapshot = useAppUpdateSnapshot();
  const actions = useAppUpdateActions(browser);
  const [open, setOpen] = useState(false);

  if (snapshot === null || !AppUpdateStatusPresenter.isActionable(snapshot.state)) {
    return null;
  }

  const { state } = snapshot;
  const view = AppUpdateStatusPresenter.present(state, null);
  const { icon: Icon, className: iconClassName } = APP_UPDATE_TONE_ICONS[state.phase === "installing" ? "busy" : "attention"];
  let label = t("updates.indicator.available");

  if (state.phase === "ready") {
    label = t("updates.indicator.ready");
  } else if (state.phase === "installing") {
    label = t("updates.indicator.installing");
  }

  const act = (action: AppUpdateAction): void => {
    if (action === "install" || action === "releasePage") {
      setOpen(false);
    }

    actions.run(action);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          aria-label={label}
          className={cn("h-7 gap-1.5 rounded-full px-2.5 text-xs", className)}
          data-phase={state.phase}
          data-testid="app-update-indicator"
          size="sm"
          title={label}
          type="button"
          variant="outline"
        >
          <Icon aria-hidden="true" className={cn("size-3.5", iconClassName)} />
          <span className="hidden md:inline">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80" data-testid="app-update-popover">
        <AppUpdateStatusCard
          layout="popover"
          trailingAction={{ label: t("updates.indicator.later"), onClick: () => setOpen(false) }}
          view={view}
          onAction={act}
          onOpenLink={actions.openLink}
        />
        {actions.failedUrl !== null && (
          <p className="mt-2 text-xs text-destructive" role="alert">
            {t("updates.openLinkFailed", { url: actions.failedUrl })}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
