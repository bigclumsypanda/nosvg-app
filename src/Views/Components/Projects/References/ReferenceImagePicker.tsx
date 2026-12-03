import { ClipboardPaste, ImagePlus, LoaderCircle } from "lucide-react";
import { type DragEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";

import { REFERENCE_IMAGE_ACCEPT } from "../../../Models/Projects/Config/ReferenceImageEncoding";
import { ReferencePasteTarget } from "../../../Models/Projects/References/ReferencePasteTarget";

interface ReferenceImagePickerProps
{
  readonly previewUrl: string | null;
  readonly caption: string | null;
  readonly busy: boolean;
  readonly invalid: boolean;
  readonly onFile: (file: Blob) => void;
  readonly onPasteRequest: () => void;
  readonly onBlur: () => void;
}

export function ReferenceImagePicker({ previewUrl, caption, busy, invalid, onFile, onPasteRequest, onBlur }: ReferenceImagePickerProps)
{
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    zoneRef.current?.focus({ preventScroll: true });
  }, []);

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const file = [...event.dataTransfer.files].find((candidate) => candidate.type.startsWith("image/")) ?? event.dataTransfer.files[0];

    if (file !== undefined) {
      onFile(file);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (ReferencePasteTarget.isPasteChord(event)) {
      event.preventDefault();
      onPasteRequest();
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={zoneRef}
        aria-busy={busy}
        aria-invalid={invalid || undefined}
        aria-label={t("project:references.dropHint")}
        className={cn(
          "relative flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-md border border-dashed bg-background p-2 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          dragging && "border-primary bg-accent",
          invalid && "border-destructive",
        )}
        data-reference-field="image"
        data-testid="reference-image-picker"
        role="button"
        tabIndex={0}
        onBlur={onBlur}
        onClick={() => inputRef.current?.click()}
        onDragLeave={() => setDragging(false)}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setDragging(true);
        }}
        onDrop={handleDrop}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();

            return;
          }

          handleKeyDown(event);
        }}
      >
        {previewUrl !== null && <img alt="" className="max-h-48 w-auto max-w-full rounded-sm object-contain" src={previewUrl} />}
        {previewUrl === null && <ImagePlus aria-hidden="true" className="size-6 text-muted-foreground" />}
        <span className="text-[11px] text-muted-foreground">{previewUrl === null ? t("project:references.dropHint") : t("project:references.replaceHint")}</span>
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-background/80 text-xs">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            {t("project:references.processing")}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[11px] text-muted-foreground">{caption}</span>
        <Button className="h-6 shrink-0 gap-1 px-1.5 text-xs" disabled={busy} size="sm" type="button" variant="ghost" onClick={onPasteRequest}>
          <ClipboardPaste aria-hidden="true" className="size-3.5" />
          {t("project:references.paste")}
        </Button>
      </div>
      <input
        ref={inputRef}
        accept={REFERENCE_IMAGE_ACCEPT}
        className="hidden"
        data-testid="reference-image-input"
        type="file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";

          if (file !== undefined) {
            onFile(file);
          }
        }}
      />
    </div>
  );
}
