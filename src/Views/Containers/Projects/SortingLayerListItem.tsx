import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";
import { ConfirmDeleteButton } from "@/Views/Components/Editor/ConfirmDeleteButton";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Badge } from "@/Views/Components/Ui/badge";
import { Input } from "@/Views/Components/Ui/input";
import type { SortingLayerListItemProps } from "@/Views/Models/Projects/Interfaces/SortingLayerListItemProps";

export function SortingLayerListItem({ row, disabled, onRename, onMoveFront, onMoveBack, onRemove }: SortingLayerListItemProps)
{
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(row.layer.name);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setName(row.layer.name);
    }
  }, [row.layer.name]);

  const commit = (): void => {
    const trimmed = name.trim();

    if (trimmed === row.layer.name) {
      setName(row.layer.name);

      return;
    }

    onRename(trimmed);
  };

  let label = (
    <Input
      ref={inputRef}
      aria-label={t("project:sortingLayers.rename", { name: row.layer.name })}
      className="h-6 min-w-0 flex-1 px-2 text-xs md:text-xs"
      disabled={disabled}
      maxLength={SORTING_LAYER_LIMITS.maxNameLength}
      value={name}
      onBlur={commit}
      onChange={(event) => setName(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }

        if (event.key === "Escape") {
          setName(row.layer.name);
        }
      }}
    />
  );

  if (row.isDefault) {
    label = (
      <span className="flex h-6 min-w-0 flex-1 items-center gap-1.5 px-2 text-xs font-medium">
        <span className="truncate">{row.layer.name}</span>
        <Badge className="h-4 px-1.5 text-[10px]" variant="secondary">{t("project:sortingLayers.builtIn")}</Badge>
      </span>
    );
  }

  return (
    <li
      className="flex min-w-0 animate-in items-center gap-1.5 border-t py-1.5 fade-in slide-in-from-top-1 duration-200 first:border-t-0"
      data-reorder-key={row.layer.id}
      data-testid={`sorting-layer-${row.layer.id}`}
    >
      <span className="w-5 shrink-0 text-center text-[10px] tabular-nums text-muted-foreground" title={t("project:sortingLayers.depth", { depth: row.depth })}>
        {row.depth}
      </span>
      {label}
      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground" title={t("project:sortingLayers.usageHint")}>
        {t("project:sortingLayers.usage", { count: row.usage })}
      </span>
      <InspectorIconButton disabled={disabled || !row.canMoveFront} label={t("project:sortingLayers.moveFront", { name: row.layer.name })} onClick={onMoveFront}>
        <ChevronUp aria-hidden="true" />
      </InspectorIconButton>
      <InspectorIconButton disabled={disabled || !row.canMoveBack} label={t("project:sortingLayers.moveBack", { name: row.layer.name })} onClick={onMoveBack}>
        <ChevronDown aria-hidden="true" />
      </InspectorIconButton>
      {row.isDefault ? <span aria-hidden="true" className="size-6 shrink-0" /> : (
        <ConfirmDeleteButton
          confirmLabel={t("project:sortingLayers.confirmDelete")}
          disabled={disabled}
          label={t("project:sortingLayers.delete", { name: row.layer.name })}
          onConfirm={onRemove}
        />
      )}
    </li>
  );
}
