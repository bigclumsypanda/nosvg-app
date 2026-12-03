import { ScrollText } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { AppVersionLabel } from "@/Shared/Lib/Models/AppVersionLabel";
import { Button } from "@/Views/Components/Ui/button";
import { AppUpdateIndicator } from "@/Views/Containers/App/AppUpdateIndicator";
import { ThemeMenu } from "@/Views/Layouts/ThemeMenu";
import { WindowTitleBar } from "@/Views/Layouts/WindowTitleBar";

export function HomeTitleBar({
  bridge,
  platform,
  version,
  onOpenErrorLog,
}: {
  readonly bridge: NativeBridge;
  readonly platform: string;
  readonly version: string;
  readonly onOpenErrorLog: () => void;
})
{
  const { t } = useTranslation();

  return (
    <WindowTitleBar bridge={bridge} contentClassName="justify-between pr-2 pl-4" platform={platform}>
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          alt=""
          aria-hidden="true"
          className="size-7 shrink-0 rounded-lg shadow-xs"
          draggable={false}
          height={28}
          src="/logo.png"
          width={28}
        />
        <span className="truncate text-sm font-semibold tracking-tight">{t("app:name")}</span>
      </div>
      <div className="flex items-center gap-1">
        <AppUpdateIndicator browser={bridge} className="mr-1" />
        <span className="hidden text-xs leading-none text-muted-foreground sm:inline">
          {t("app:shell.version", { version: AppVersionLabel.format(version) })}
        </span>
        <Button
          aria-label={t("app:errorLog.button")}
          className="size-8"
          data-testid="home-error-log"
          size="icon"
          title={t("app:errorLog.button")}
          type="button"
          variant="ghost"
          onClick={onOpenErrorLog}
        >
          <ScrollText aria-hidden="true" />
        </Button>
        <ThemeMenu />
      </div>
    </WindowTitleBar>
  );
}
