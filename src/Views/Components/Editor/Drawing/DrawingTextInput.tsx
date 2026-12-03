import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { DrawingTextInputProps } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingTextInputProps";

export function DrawingTextInput({ x, y, color, fontSizePx, onCommit, onCancel }: DrawingTextInputProps)
{
  const { t } = useTranslation("editor");
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      onCommit(value);

      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <input
      ref={inputRef}
      aria-label={t("drawing.textPlaceholder")}
      className="absolute z-30 min-w-40 rounded-sm border border-dashed border-primary bg-background/80 px-1 py-0 leading-tight outline-none"
      data-testid="drawing-text-input"
      placeholder={t("drawing.textPlaceholder")}
      style={{
        left: `${x}px`,
        top: `${y - fontSizePx}px`,
        color,
        fontSize: `${Math.max(12, fontSizePx)}px`,
      }}
      type="text"
      value={value}
      onBlur={() => onCommit(value)}
      onChange={(event) => setValue(event.currentTarget.value)}
      onKeyDown={handleKeyDown}
    />
  );
}
