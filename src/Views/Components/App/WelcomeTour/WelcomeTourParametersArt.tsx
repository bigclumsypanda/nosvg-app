import { Blend, ChevronDown, Hash, Layers, List, type LucideIcon, Palette, SlidersHorizontal, ToggleRight, Type } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";
import { cn } from "@/Views/Lib/Cn/cn";
import { WELCOME_TOUR_CAR_GROUP, WELCOME_TOUR_PARAMETER_GROUPS } from "@/Views/Models/App/Config/WelcomeTourArtConfig";
import { WELCOME_TOUR_RISE } from "@/Views/Models/App/Config/WelcomeTourMotionConfig";
import type { WelcomeTourParameterGroup } from "@/Views/Models/App/Interfaces/WelcomeTourParameterGroup";

import { WelcomeTourCar } from "./WelcomeTourCar";

const KIND_ICONS: Readonly<Record<ParameterKind, LucideIcon>> = { color: Palette, number: Hash, opacity: Blend, boolean: ToggleRight, enum: List, text: Type };
const STEP = 140;
const FIELD = "flex h-5 min-w-0 items-center gap-1.5 rounded-sm border bg-background px-1.5 text-[10px]";

function Control({ row, delay }: { readonly row: WelcomeTourParameterGroup["rows"][number]; readonly delay: number })
{
  if (row.kind === "color") {
    return (
      <span className={FIELD}>
        <span className="size-3 shrink-0 rounded-[3px] border" style={{ backgroundColor: row.value }} />
        <span className="truncate font-mono">{row.value.toUpperCase()}</span>
      </span>
    );
  }

  if (row.kind === "number" || row.kind === "opacity") {
    return (
      <span className="flex items-center gap-1.5">
        <span className="relative h-1 flex-1 rounded-full bg-muted">
          <span className="nosvg-grow-x absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(row.fill ?? 0) * 100}%`, animationDelay: `${delay + 150}ms` }} />
        </span>
        <span className={cn(FIELD, "w-9 justify-end font-mono")}>{row.value}</span>
      </span>
    );
  }

  if (row.kind === "boolean") {
    return (
      <span className="flex h-4 w-7 items-center justify-end justify-self-end rounded-full bg-primary p-0.5">
        <span className="size-3 rounded-full bg-primary-foreground" />
      </span>
    );
  }

  return (
    <span className={cn(FIELD, "justify-between")}>
      <span className="truncate">{row.value}</span>
      {row.kind === "enum" && <ChevronDown aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />}
    </span>
  );
}

export function WelcomeTourParametersArt()
{
  const { t } = useTranslation("onboarding");
  const starts = WELCOME_TOUR_PARAMETER_GROUPS.map((_, index) => WELCOME_TOUR_PARAMETER_GROUPS.slice(0, index).reduce((slots, group) => slots + group.rows.length + 1, 0));

  return (
    <div className="grid grid-cols-[9.5rem_1fr] items-stretch gap-3">
      <div className="flex animate-in flex-col gap-2 rounded-xl border bg-card p-3 shadow-sm duration-500 ease-out fill-mode-both fade-in zoom-in-95" style={{ animationDelay: "150ms" }}>
        <span className="self-start rounded-sm bg-primary px-1.5 py-px text-[10px] text-primary-foreground">{t("slides.welcome.art.frame")}</span>
        <div className="nosvg-checkerboard flex flex-1 items-center justify-center rounded-md border px-4 py-3">
          <WelcomeTourCar upright />
        </div>
      </div>
      <div className="flex animate-in flex-col gap-1.5 rounded-xl border bg-card p-3 shadow-sm duration-500 ease-out fill-mode-both fade-in zoom-in-95" style={{ animationDelay: "300ms" }}>
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal aria-hidden="true" className="size-3 text-muted-foreground" />
          <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">{t("slides.parameters.art.title")}</span>
          <span className="ml-auto rounded-sm bg-muted px-1.5 py-px text-[10px] text-muted-foreground">{WELCOME_TOUR_CAR_GROUP}</span>
        </div>
        {WELCOME_TOUR_PARAMETER_GROUPS.map((group, groupIndex) => {
          const groupDelay = 500 + (starts[groupIndex] ?? 0) * STEP;

          return (
            <div key={group.layer} className="flex flex-col gap-1">
              <span className={cn("flex items-center gap-1.5 text-[11px] font-medium", WELCOME_TOUR_RISE)} style={{ animationDelay: `${groupDelay}ms` }}>
                <Layers aria-hidden="true" className="size-3 text-muted-foreground" />
                {group.layer}
                <span className="ml-auto text-[10px] font-normal text-muted-foreground tabular-nums">{group.rows.length}</span>
              </span>
              {group.rows.map((row, rowIndex) => {
                const Icon = KIND_ICONS[row.kind];
                const delay = groupDelay + (rowIndex + 1) * STEP;

                return (
                  <span key={row.name} className={cn("grid grid-cols-[5.5rem_1fr] items-center gap-2 pl-1 text-[11px]", WELCOME_TOUR_RISE)} style={{ animationDelay: `${delay}ms` }}>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Icon aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
                      <span className="truncate">{row.name}</span>
                    </span>
                    <Control delay={delay} row={row} />
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
