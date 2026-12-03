import { useTranslation } from "react-i18next";

import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { Button } from "@/Views/Components/Ui/button";
import { Progress } from "@/Views/Components/Ui/progress";
import { cn } from "@/Views/Lib/Cn/cn";
import { APP_UPDATE_TONE_ICONS } from "@/Views/Models/Updates/Config/AppUpdateToneIcons";
import type { AppUpdateStatusCardProps } from "@/Views/Models/Updates/Interfaces/AppUpdateStatusCardProps";
import type { AppUpdateText } from "@/Views/Models/Updates/Interfaces/AppUpdateText";
import type { AppUpdateAction } from "@/Views/Models/Updates/Types/AppUpdateAction";
import { DateTimeFormatter } from "@/Views/Translations";

import { ReleaseNotes } from "./ReleaseNotes";

export function AppUpdateStatusCard({ view, layout, onAction, onOpenLink, trailingAction }: AppUpdateStatusCardProps)
{
  const { t, i18n } = useTranslation("app");
  const { icon: Icon, className: iconClassName } = APP_UPDATE_TONE_ICONS[view.tone];
  const popover = layout === "popover";
  const text = (entry: AppUpdateText): string => (entry.values === undefined ? t(entry.key) : t(entry.key, entry.values));
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : "en";
  const published = view.release?.publishedAt ?? null;
  const notes = view.release?.notes?.trim() ?? "";

  const actionLabel = (action: AppUpdateAction, index: number): string => {
    if (view.tone === "error" && index === 0) {
      return t("updates.actions.retry");
    }

    return t(`updates.actions.${action}`);
  };

  const actions = (view.actions.length > 0 || trailingAction !== undefined) && (
    <div className={cn("flex shrink-0 gap-2", popover && "justify-end")}>
      {trailingAction !== undefined && (
        <Button size="sm" type="button" variant="ghost" onClick={trailingAction.onClick}>
          {trailingAction.label}
        </Button>
      )}
      {view.actions.map((action, index) => (
        <Button
          key={action}
          data-testid={`app-update-action-${action}`}
          size="sm"
          type="button"
          variant={index === 0 ? "default" : "outline"}
          onClick={() => onAction(action)}
        >
          {actionLabel(action, index)}
        </Button>
      ))}
    </div>
  );

  return (
    <div className={cn("flex flex-col gap-3", !popover && "rounded-lg border p-3")} data-testid="app-update-status" data-tone={view.tone}>
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
          <Icon aria-hidden="true" className={cn("size-4", iconClassName)} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span aria-live="polite" className="font-medium" role="status">
            {text(view.title)}
          </span>
          {view.detail !== null && <span className="text-xs text-muted-foreground">{text(view.detail)}</span>}
          {published !== null && (
            <span className="text-xs text-muted-foreground">
              {t("updates.published", { date: DateTimeFormatter.formatDateTime(published, language, { dateStyle: "medium" }) })}
            </span>
          )}
        </div>
        {!popover && actions}
      </div>
      {typeof view.progress === "number" && (
        <div className="flex items-center gap-3">
          <Progress aria-label={text(view.title)} className="h-1.5" value={Math.round(view.progress * 100)} />
          <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{Math.round(view.progress * 100)}%</span>
        </div>
      )}
      {view.release !== null && notes.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t pt-3">
          <span className="text-xs font-medium">{t("updates.whatsNew", { version: view.release.version })}</span>
          {/* A plain scroller: Radix ScrollArea injects an inline <style> the production CSP blocks. */}
          <div className={cn("overflow-y-auto pr-1", popover ? "max-h-40" : "max-h-64")}>
            <ReleaseNotes notes={notes} onOpenLink={onOpenLink} />
          </div>
        </div>
      )}
      {popover && actions}
    </div>
  );
}
