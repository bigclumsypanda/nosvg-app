import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Toggle } from "@/Views/Components/Ui/toggle";
import type { BooleanControlProps } from "@/Views/Models/Editor/Inspector/Interfaces/BooleanControlProps";
import { MixedValueGuard } from "@/Views/Models/Editor/Inspector/Models/MixedValueGuard";

export function BooleanControl({ label, value, onChange, disabled = false, icons }: BooleanControlProps)
{
  const { t } = useTranslation("editor");
  const mixed = MixedValueGuard.is(value);
  const accessibleLabel = mixed ? t("inspector.mixedLabel", { label }) : label;
  const isOn = value === true;
  let Icon: LucideIcon | null = null;

  if (icons !== undefined) {
    if (isOn) {
      Icon = icons.on;
    } else {
      Icon = icons.off;
    }
  }

  let toggleLabel = t("inspector.off");

  if (mixed) {
    toggleLabel = t("inspector.mixed");
  } else if (isOn) {
    toggleLabel = t("inspector.on");
  }

  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Toggle
        aria-label={accessibleLabel}
        className="h-6 min-w-16 gap-1.5 px-2 text-[11px] data-[state=on]:border-primary/30 data-[state=on]:bg-primary/10 data-[state=on]:text-primary [&_svg:not([class*='size-'])]:size-3.5"
        data-mixed={mixed ? "true" : undefined}
        disabled={disabled}
        pressed={mixed ? false : value}
        variant="outline"
        size="sm"
        onPressedChange={onChange}
      >
        {Icon !== null && !mixed && <Icon aria-hidden="true" />}
        {toggleLabel}
      </Toggle>
    </div>
  );
}
