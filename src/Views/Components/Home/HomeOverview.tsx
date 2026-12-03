import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import type { HomeOverviewTile } from "@/Views/Models/Home/Interfaces/HomeOverviewTile";
import type { HomeSettingsView } from "@/Views/Models/Home/Types/HomeSettingsView";

export interface HomeOverviewProps
{
  readonly tiles: readonly HomeOverviewTile[];
  readonly onOpen: (view: HomeSettingsView) => void;
}

const ICON_TONE: Readonly<Record<HomeOverviewTile["tone"], string>> = {
  neutral: "bg-muted text-foreground/70",
  attention: "bg-warning/12 text-warning",
  live: "bg-success/12 text-success",
};

const VALUE_CHIP = "flex h-9 shrink-0 items-center rounded-lg ring-1 ring-inset";

const VALUE_TONE: Readonly<Record<HomeOverviewTile["tone"], string>> = {
  neutral: "bg-muted/60 text-foreground ring-border",
  attention: "bg-warning/10 text-warning ring-warning/25",
  live: "bg-success/10 text-success ring-success/25",
};

export function HomeOverview({ tiles, onOpen }: HomeOverviewProps)
{
  const { t } = useTranslation();

  return (
    <section aria-label={t("home:overview.label")} className="@container overflow-hidden" data-testid="home-overview">
      <div className="-ml-px grid grid-cols-2 @[56rem]:grid-cols-4">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          const opens = tile.opens;

          const body = (
            <>
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", ICON_TONE[tile.tone])}>
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-xs text-muted-foreground">{tile.label}</span>
                {tile.display === "text" && <span className="truncate text-sm font-semibold leading-snug" title={tile.value}>{tile.value}</span>}
                <span className={cn("truncate text-xs text-muted-foreground", tile.tone === "attention" && "text-warning")}>{tile.detail}</span>
              </span>
              {tile.display === "metric" && <span className={cn(VALUE_CHIP, "min-w-10 justify-center px-2.5 text-lg font-semibold tabular-nums", VALUE_TONE[tile.tone])}>{tile.value}</span>}
              {tile.display === "status" && (
                <span className={cn(VALUE_CHIP, "gap-2 px-3 text-sm font-semibold", VALUE_TONE[tile.tone])}>
                  <span aria-hidden="true" className={cn("size-2 rounded-full", tile.tone === "live" ? "bg-success" : "bg-muted-foreground/50")} />
                  {tile.value}
                </span>
              )}
            </>
          );

          const className = "flex min-w-0 items-center gap-3 border-t border-l px-4 py-3 text-left";

          if (opens === null) {
            return <div key={tile.id} className={className} data-testid={`home-overview-${tile.id}`}>{body}</div>;
          }

          return (
            <button
              key={tile.id}
              className={cn(className, "transition-colors hover:bg-accent/40 focus-visible:bg-accent/40 focus-visible:outline-none")}
              data-testid={`home-overview-${tile.id}`}
              type="button"
              onClick={() => onOpen(opens)}
            >
              {body}
            </button>
          );
        })}
      </div>
    </section>
  );
}
