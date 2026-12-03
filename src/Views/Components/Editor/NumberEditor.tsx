import { type PointerEvent, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "@/Views/Components/Ui/input";
import { Slider } from "@/Views/Components/Ui/slider";
import { cn } from "@/Views/Lib/Cn/cn";
import { INSPECTOR_NUMBER_INPUT_CLASS } from "@/Views/Models/Editor/Inspector/Config/InspectorFieldClass";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";
import { ParameterDraftKeys } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterDraftKeys";
import { ParameterValuePresenter } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterValuePresenter";

import { ParameterRow } from "./ParameterRow";

const SCRUB_PX_PER_STEP = 2;

export function NumberEditor({ model, draft, disabled, describedBy, onDraftChange, onDraftCommit, onDraftCancel, onScrub, onScrubEnd }: ParameterEditorProps)
{
  const { t } = useTranslation("editor");
  const range = ParameterValuePresenter.range(model);
  const step = ParameterValuePresenter.step(model, range);
  const typed = Number(draft);
  const current = draft.trim() !== "" && Number.isFinite(typed) ? typed : null;
  // Radix reports a keyboard step's commit before its change; the same-value change after it must not reopen a preview.
  const committedRef = useRef<number | null>(null);
  const scrubRef = useRef<{ readonly pointerId: number; readonly startX: number; readonly startValue: number } | null>(null);

  const startScrub = (event: PointerEvent<HTMLSpanElement>): void => {
    if (disabled || event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const startValue = current ?? (typeof model.value === "number" ? model.value : (range?.min ?? 0));
    scrubRef.current = { pointerId: event.pointerId, startX: event.clientX, startValue };
  };

  const moveScrub = (event: PointerEvent<HTMLSpanElement>): void => {
    const scrub = scrubRef.current;

    if (scrub === null || scrub.pointerId !== event.pointerId) {
      return;
    }

    const steps = (event.clientX - scrub.startX) / SCRUB_PX_PER_STEP;
    onScrub(ParameterValuePresenter.snap(scrub.startValue + steps * step, step, range));
  };

  const endScrub = (event: PointerEvent<HTMLSpanElement>): void => {
    if (scrubRef.current?.pointerId !== event.pointerId) {
      return;
    }

    scrubRef.current = null;
    onScrubEnd();
  };

  return (
    <ParameterRow
      iconProps={{
        className: disabled ? undefined : "cursor-ew-resize touch-none hover:bg-accent hover:text-accent-foreground",
        onPointerDown: startScrub,
        onPointerMove: moveScrub,
        onPointerUp: endScrub,
        onPointerCancel: endScrub,
      }}
      model={model}
      control={
        <>
          {range !== null && (
            <Slider
              aria-label={`${model.parameter.name} scrubber`}
              aria-valuetext={model.mixed ? t("inspector.mixed") : draft}
              className="h-4 min-w-0 flex-1"
              disabled={disabled}
              max={range.max}
              min={range.min}
              step={step}
              value={[current === null ? ParameterValuePresenter.sliderValue(model, range.min, range.max) : Math.min(range.max, Math.max(range.min, current))]}
              onValueChange={([value]) => {
                const committed = committedRef.current;
                committedRef.current = null;

                if (value !== undefined && value !== committed) {
                  onScrub(ParameterValuePresenter.snap(value, step, range));
                }
              }}
              onValueCommit={([value]) => {
                committedRef.current = value ?? null;
                onScrubEnd(value === undefined ? undefined : ParameterValuePresenter.snap(value, step, range));
              }}
            />
          )}
          <Input
            aria-describedby={describedBy}
            aria-invalid={describedBy !== undefined}
            aria-label={model.parameter.name}
            className={cn("h-7 shrink-0 px-2 text-right text-xs", range === null ? "w-full" : "w-14", INSPECTOR_NUMBER_INPUT_CLASS)}
            disabled={disabled}
            inputMode="decimal"
            max={range?.max}
            min={range?.min}
            placeholder={model.mixed ? t("inspector.mixed") : undefined}
            step={step}
            type="number"
            value={draft}
            onBlur={onDraftCommit}
            onChange={(event) => onDraftChange(event.currentTarget.value)}
            onKeyDown={(event) => ParameterDraftKeys.handle(event, onDraftCancel)}
          />
        </>
      }
    />
  );
}
