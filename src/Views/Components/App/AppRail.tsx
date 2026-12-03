import { ChevronsLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

import { TabsList, TabsTrigger } from "@/Views/Components/Ui/tabs";
import { cn } from "@/Views/Lib/Cn/cn";
import { AppRailStatus } from "@/Views/Models/App/AppRailStatus";
import type { AppRailProps } from "@/Views/Models/App/Interfaces/AppRailProps";
import type { AppRailBadge } from "@/Views/Models/App/Types/AppRailBadge";

const TILE_CLASS = "relative flex size-10 flex-none items-center justify-center rounded-lg transition-colors group-hover/rail:bg-accent group-aria-selected/rail:bg-accent";

const CAPTION_CLASS =
  "max-w-full truncate text-[11px] font-normal leading-tight text-muted-foreground transition-colors group-hover/rail:text-foreground group-aria-selected/rail:font-medium group-aria-selected/rail:text-foreground";

export function AppRail<TValue extends string>({ label, items, status, testId, testIdPrefix, isDisabled, mode, className, inert }: AppRailProps<TValue>)
{
  const { t } = useTranslation();
  const compact = mode?.compact ?? true;

  return (
    <nav
      aria-label={label}
      className={cn("flex shrink-0 flex-col items-center gap-2 border-r bg-card py-3 transition-[width] duration-200", compact ? "w-14" : "w-[76px]", className)}
      data-rail-mode={compact ? "compact" : "captions"}
      data-testid={testId}
      inert={inert}
    >
      <TabsList className={cn("h-auto w-full bg-transparent p-0", compact ? "gap-1 px-2" : "gap-1.5 px-1")} variant="line">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <TabsTrigger
              key={item.value}
              aria-label={t(item.labelKey)}
              className="group/rail h-auto flex-none flex-col justify-start! gap-0.5 rounded-lg border-0 p-0 text-muted-foreground after:hidden hover:text-foreground aria-selected:text-foreground"
              data-testid={`${testIdPrefix}-${item.value}`}
              disabled={isDisabled?.(item.value) === true}
              value={item.value}
            >
              <span className={TILE_CLASS}>
                <Icon aria-hidden="true" className="size-4!" />
                <RailBadge badge={status === undefined ? null : AppRailStatus.badge(item.topic, status)} />
              </span>
              {!compact && (
                <span aria-hidden="true" className={CAPTION_CLASS}>
                  {t(item.captionKey)}
                </span>
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {mode !== undefined && <RailModeSwitch compact={compact} onCompactChange={mode.onCompactChange} />}
    </nav>
  );
}

function RailModeSwitch({ compact, onCompactChange }: { readonly compact: boolean; readonly onCompactChange: (compact: boolean) => void })
{
  const { t } = useTranslation();

  return (
    <button
      aria-label={compact ? t("common:rail.showCaptions") : t("common:rail.hideCaptions")}
      aria-pressed={compact}
      className="group/rail mt-auto flex flex-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      data-testid="rail-mode-switch"
      type="button"
      onClick={() => onCompactChange(!compact)}
    >
      <span className={TILE_CLASS}>
        <ChevronsLeft aria-hidden="true" className={cn("size-4 transition-transform duration-200", compact && "rotate-180")} />
      </span>
    </button>
  );
}

function RailBadge({ badge }: { readonly badge: AppRailBadge })
{
  if (badge === null) {
    return null;
  }

  if (badge.kind === "dot") {
    return (
      <span
        aria-hidden="true"
        className={cn("absolute right-1.5 top-1.5 size-2 rounded-full ring-2 ring-card", badge.tone === "ok" ? "bg-success" : "bg-warning")}
      />
    );
  }

  return (
    <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-card">
      {badge.value > 99 ? "99+" : badge.value}
    </span>
  );
}
