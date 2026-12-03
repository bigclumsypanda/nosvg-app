import { useRef, useState } from "react";
import { RgbaColorPicker } from "react-colorful";
import { useTranslation } from "react-i18next";

import { Input } from "@/Views/Components/Ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/Views/Components/Ui/popover";
import { DEFAULT_COLOR } from "@/Views/Models/Editor/SemanticParameters/Config/DefaultColor";
import type { ParameterEditorProps } from "@/Views/Models/Editor/SemanticParameters/Interfaces/ParameterEditorProps";
import { ParameterColorCodec } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterColorCodec";
import { ParameterDraftKeys } from "@/Views/Models/Editor/SemanticParameters/Models/ParameterDraftKeys";

import { ParameterRow } from "./ParameterRow";

export function ColorEditor({ model, draft, disabled, describedBy, onDraftChange, onDraftCommit, onDraftCancel, onScrub, onScrubEnd }: ParameterEditorProps)
{
  const { t } = useTranslation("editor");
  const fieldRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const color = ParameterColorCodec.parse(model.mixed ? DEFAULT_COLOR : draft) ?? ParameterColorCodec.parse(DEFAULT_COLOR)!;
  const swatch = model.mixed ? "transparent" : ParameterColorCodec.format(color, true);

  const changePickerOpen = (open: boolean): void => {
    setPickerOpen(open);

    if (!open) {
      onScrubEnd();
    }
  };

  const togglePicker = (): void => changePickerOpen(!pickerOpen);

  return (
    <ParameterRow
      model={model}
      control={
        <Popover open={pickerOpen} onOpenChange={changePickerOpen}>
          <PopoverAnchor asChild>
            <div
              ref={fieldRef}
              aria-disabled={disabled}
              className="flex h-7 w-full min-w-0 items-center gap-1.5 rounded-md border border-input bg-background pr-1 pl-1 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 aria-disabled:opacity-50 aria-[invalid=true]:border-destructive"
            >
              <button
                aria-expanded={pickerOpen}
                aria-label={`${model.parameter.name} picker`}
                className="size-5 shrink-0 overflow-hidden rounded-[4px] border border-black/10 bg-[linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%)] bg-size-[8px_8px] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed dark:border-white/15"
                disabled={disabled}
                type="button"
                onClick={togglePicker}
              >
                <span aria-hidden="true" className="block size-full" style={{ backgroundColor: swatch }} />
              </button>
              <Input
                aria-describedby={describedBy}
                aria-invalid={describedBy !== undefined}
                aria-label={model.parameter.name}
                className="h-6 min-w-0 flex-1 border-0 bg-transparent px-0 font-mono text-[11px] uppercase shadow-none focus-visible:ring-0 dark:bg-transparent"
                disabled={disabled}
                placeholder={model.mixed ? t("inspector.mixed") : undefined}
                spellCheck={false}
                type="text"
                value={draft}
                onBlur={onDraftCommit}
                onChange={(event) => onDraftChange(event.currentTarget.value)}
                onClick={togglePicker}
                onKeyDown={(event) => ParameterDraftKeys.handle(event, onDraftCancel)}
              />
            </div>
          </PopoverAnchor>
          <PopoverContent
            align="end"
            className="w-56 p-2"
            side="left"
            onCloseAutoFocus={(event) => event.preventDefault()}
            onInteractOutside={(event) => {
              if (event.target instanceof Node && fieldRef.current?.contains(event.target) === true) {
                event.preventDefault();
              }
            }}
            onKeyUp={() => onScrubEnd()}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onPointerUp={() => onScrubEnd()}
          >
            <RgbaColorPicker
              className="w-full"
              color={color}
              onChange={(next) => onScrub(ParameterColorCodec.format(next, ParameterColorCodec.hasAlpha(draft)))}
              style={{ height: "10rem", width: "100%" }}
            />
          </PopoverContent>
        </Popover>
      }
    />
  );
}
