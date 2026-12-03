import { Layers3, Settings2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Input } from "@/Views/Components/Ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { cn } from "@/Views/Lib/Cn/cn";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

import { INSPECTOR_NUMBER_INPUT_CLASS } from "../../Models/Editor/Inspector/Config/InspectorFieldClass";
import { SORTING_SELECT_VALUES } from "../../Models/Editor/Inspector/Config/LayerSortingSelectValues";
import type { LayerSortingControlsProps } from "../../Models/Editor/Inspector/Interfaces/LayerSortingControlsProps";
import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";
import { LayerSortingModelFactory } from "../../Models/Editor/Inspector/Models/LayerSortingModelFactory";
import { MixedValueGuard } from "../../Models/Editor/Inspector/Models/MixedValueGuard";

export function LayerSortingControls({ session, model, sortingLayers, onManageSortingLayers }: LayerSortingControlsProps)
{
  const { t } = useTranslation("editor");
  const { locked } = useEditLock();
  const orderRef = useRef<HTMLInputElement>(null);
  const treeState = session.engine.treeState();
  const sorting = useMemo(() => LayerSortingModelFactory.create(treeState, model.roots, sortingLayers), [model.roots, sortingLayers, treeState]);
  const ownOrderText = MixedValueGuard.is(sorting.ownOrder) || sorting.ownOrder === null ? "" : String(sorting.ownOrder);
  const [order, setOrder] = useState(ownOrderText);
  const [invalid, setInvalid] = useState(false);
  const nameOf = (id: string): string => sorting.options.find((layer) => layer.id === id)?.name ?? id;

  useEffect(() => {
    if (document.activeElement !== orderRef.current) {
      setOrder(ownOrderText);
      setInvalid(false);
    }
  }, [ownOrderText]);

  const submit = (patch: Pick<Extract<DocumentOperation, { type: "set_layer_sorting" }>, "sortingLayer" | "sortingOrder">, label: string): void => {
    const operations: DocumentOperation[] = model.roots.map((root) => ({ type: "set_layer_sorting", layerId: root.id, ...patch }));

    try {
      InspectorEditCoordinator.for(session.engine).submit({ operations, label });
    } catch (error) {
      console.warn("[nosvg] draw order change rejected", error);
    }
  };

  const commitOrder = (): void => {
    const text = order.trim();

    if (text === ownOrderText) {
      return;
    }

    if (text.length === 0) {
      submit({ sortingOrder: null }, "Inspector draw order");

      return;
    }

    const value = Number(text);

    if (!SortingLayerCatalog.isValidOrder(value)) {
      setInvalid(true);

      return;
    }

    submit({ sortingOrder: value }, "Inspector draw order");
  };

  let selectValue: string = SORTING_SELECT_VALUES.inherit;
  let orderPlaceholder = t("inspector.sorting.orderInherited", { order: sorting.inherited?.order ?? 0 });

  if (MixedValueGuard.is(sorting.ownLayer)) {
    selectValue = SORTING_SELECT_VALUES.mixed;
  } else if (sorting.ownLayer !== null) {
    selectValue = sorting.ownLayer;
  }

  if (MixedValueGuard.is(sorting.ownOrder)) {
    orderPlaceholder = t("inspector.mixed");
  }

  let summary = t("inspector.sorting.summaryMixed");

  if (!MixedValueGuard.is(sorting.effectiveLayer) && !MixedValueGuard.is(sorting.effectiveOrder)) {
    const summaryKey = sorting.inheritedFrom === null ? "inspector.sorting.summary" : "inspector.sorting.summaryFrom";

    summary = t(summaryKey, { layer: nameOf(sorting.effectiveLayer), order: sorting.effectiveOrder, source: sorting.inheritedFrom });
  }

  return (
    <div className="flex flex-col gap-1.5" data-testid="inspector-sorting">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Layers3 aria-hidden="true" className="size-3.5" />
          {t("inspector.sorting.layer")}
        </span>
        <div className="flex min-w-0 items-center gap-0.5">
          <Select
            disabled={locked}
            value={selectValue}
            onValueChange={(value) => {
              if (value !== SORTING_SELECT_VALUES.mixed) {
                submit({ sortingLayer: value === SORTING_SELECT_VALUES.inherit ? null : value }, "Inspector sorting layer");
              }
            }}
          >
            <SelectTrigger aria-label={t("inspector.sorting.layer")} className="h-7 w-40 px-2 text-xs data-[size=default]:h-7" data-testid="inspector-sorting-layer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" className="w-(--radix-select-trigger-width)" position="popper">
              {MixedValueGuard.is(sorting.ownLayer) && (
                <SelectItem className="text-xs" disabled value={SORTING_SELECT_VALUES.mixed}>
                  {t("inspector.mixed")}
                </SelectItem>
              )}
              <SelectItem className="text-xs" value={SORTING_SELECT_VALUES.inherit}>
                {sorting.inherited === null ? t("inspector.sorting.inheritPlain") : t("inspector.sorting.inherit", { name: nameOf(sorting.inherited.layer) })}
              </SelectItem>
              {sorting.options.map((layer) => (
                <SelectItem key={layer.id} className="text-xs" value={layer.id}>
                  {layer.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {onManageSortingLayers !== undefined && (
            <InspectorIconButton label={t("inspector.sorting.manage")} onClick={onManageSortingLayers}>
              <Settings2 aria-hidden="true" />
            </InspectorIconButton>
          )}
        </div>
      </div>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <label className="text-xs text-muted-foreground" htmlFor="inspector-sorting-order">
          {t("inspector.sorting.order")}
        </label>
        <Input
          ref={orderRef}
          id="inspector-sorting-order"
          aria-invalid={invalid || undefined}
          className={cn("h-7 w-16 px-2 text-right text-xs", INSPECTOR_NUMBER_INPUT_CLASS)}
          data-testid="inspector-sorting-order"
          disabled={locked}
          inputMode="numeric"
          max={SORTING_LAYER_LIMITS.maxOrder}
          min={-SORTING_LAYER_LIMITS.maxOrder}
          placeholder={orderPlaceholder}
          step={1}
          title={t("inspector.sorting.orderHint")}
          type="number"
          value={order}
          onBlur={commitOrder}
          onChange={(event) => {
            setOrder(event.currentTarget.value);
            setInvalid(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground" data-testid="inspector-sorting-summary">
        {summary}
      </p>
      {invalid && (
        <p className="text-xs text-destructive" role="alert">
          {t("inspector.sorting.invalidOrder", { max: SORTING_LAYER_LIMITS.maxOrder })}
        </p>
      )}
    </div>
  );
}
