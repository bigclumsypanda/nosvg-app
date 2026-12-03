import { Download, Link2, Loader2, Unlink2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ExportCancellationError } from "@/Application/Documents/Export/ExportCancellationError";
import { RasterExportValidationError } from "@/Application/Documents/Export/RasterExportValidationError";
import { SvgExportError } from "@/Application/Documents/Export/SvgExportError";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { ExportProgress } from "@/Application/Documents/Interfaces/ExportProgress";
import type { RasterExportSettings } from "@/Application/Documents/Interfaces/RasterExportSettings";
import type { SelectedAssetExportRequest } from "@/Application/Documents/Interfaces/SelectedAssetExportRequest";
import { SubtreeExtractionError } from "@/Application/Documents/Subtree/SubtreeExtractionError";
import type { AssetExportFormat } from "@/Application/Documents/Types/AssetExportFormat";
import { isLayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";
import { ExportFormatPicker } from "@/Views/Components/Editor/Export/ExportFormatPicker";
import { ExportProgressPanel } from "@/Views/Components/Editor/Export/ExportProgressPanel";
import { ExportSettingRow } from "@/Views/Components/Editor/Export/ExportSettingRow";
import { PrefixedField } from "@/Views/Components/Editor/PrefixedField";
import { SegmentButton } from "@/Views/Components/Editor/SegmentButton";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Input } from "@/Views/Components/Ui/input";
import { Toggle } from "@/Views/Components/Ui/toggle";
import { EXPORT_NUMBER_INPUT_CLASS as NUMBER_INPUT_CLASS } from "@/Views/Models/Editor/Export/Config/ExportDialogClasses";
import { EXPORT_DONE_HOLD_MS } from "@/Views/Models/Editor/Export/Config/ExportProgressConfig";
import { ExportDialogValues } from "@/Views/Models/Editor/Export/Models/ExportDialogValues";

export interface CapturedSelectionExport
{
  readonly snapshot: DocumentSnapshot;
  readonly layerIds: readonly string[];
  readonly suggestedDirectory?: string;
  readonly suggestedName?: string;
  readonly initialFormat?: AssetExportFormat;
  readonly initialSettings?: RasterExportSettings;
  readonly aspectRatio?: number;
  readonly isCurrent?: () => boolean;
}

interface SelectionExportDialogProps
{
  readonly request: CapturedSelectionExport;
  readonly onCancel: () => void;
  readonly onExport: (request: SelectedAssetExportRequest) => Promise<void>;
}

export function SelectionExportDialog({ request, onCancel, onExport }: SelectionExportDialogProps)
{
  const { t } = useTranslation("editor");
  const initial = request.initialSettings ?? {};
  const [format, setFormat] = useState<AssetExportFormat>(request.initialFormat ?? "svg");
  const [width, setWidth] = useState(ExportDialogValues.toInput(initial.width));
  const [height, setHeight] = useState(ExportDialogValues.toInput(initial.height));
  const [aspectLocked, setAspectLocked] = useState(initial.aspectLocked ?? true);
  const [scalePreset, setScalePreset] = useState<"1x" | "2x" | "custom">(initial.scalePreset ?? (initial.scale === 2 ? "2x" : "1x"));
  const [scale, setScale] = useState(ExportDialogValues.toInput(initial.scale ?? 1));
  const [backgroundColor, setBackgroundColor] = useState(initial.background?.kind === "solid" ? initial.background.color : "#ffffff");
  const [transparent, setTransparent] = useState(initial.background?.kind !== "solid");
  const [padding, setPadding] = useState(ExportDialogValues.toInput(initial.padding ?? 0));
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortController = useRef<AbortController | null>(null);

  const names = request.layerIds.map((id) => request.snapshot.manifest.layers[id]?.name ?? id);
  const targetName = names.length === 0 ? (request.suggestedName ?? request.snapshot.manifest.document.name) : names.join(", ");

  const close = (): void => {
    abortController.current?.abort();
    abortController.current = null;
    onCancel();
  };

  const submit = (): void => {
    if (pending) {
      return;
    }

    const parsedWidth = ExportDialogValues.parseOptionalPositive(width);
    const parsedHeight = ExportDialogValues.parseOptionalPositive(height);
    const parsedPadding = Number(padding);
    const customScale = Number(scale);

    if (width.trim() !== "" && parsedWidth === null) {
      setError(t("exportDialog.errors.invalidDimension"));

      return;
    }

    if (height.trim() !== "" && parsedHeight === null) {
      setError(t("exportDialog.errors.invalidDimension"));

      return;
    }

    if (!Number.isFinite(parsedPadding) || parsedPadding < 0) {
      setError(t("exportDialog.errors.padding"));

      return;
    }

    if (
      (format === "png" || isLayeredExportFormat(format))
      && scalePreset === "custom"
      && (!Number.isFinite(customScale) || customScale <= 0)
    ) {
      setError(t("exportDialog.errors.scale"));

      return;
    }

    const hasExplicitDimensions = parsedWidth !== null || parsedHeight !== null;
    const isRaster = format === "png" || isLayeredExportFormat(format);
    const usePresetScale = isRaster && !hasExplicitDimensions;
    let selectedScale: number | undefined;

    if (usePresetScale) {
      if (scalePreset === "custom") {
        selectedScale = customScale;
      } else if (scalePreset === "2x") {
        selectedScale = 2;
      } else {
        selectedScale = 1;
      }
    }

    const hasSelectedScale = selectedScale !== undefined;
    const isCustomScale = scalePreset === "custom";
    let exportScalePreset: "1x" | "2x" | undefined;

    if (hasSelectedScale && !isCustomScale) {
      exportScalePreset = scalePreset;
    }

    const layered = isLayeredExportFormat(format);

    const settings: RasterExportSettings = {
      width: parsedWidth ?? undefined,
      height: parsedHeight ?? undefined,
      aspectLocked,
      scale: selectedScale === undefined || scalePreset !== "custom" ? undefined : customScale,
      scalePreset: exportScalePreset,
      background: layered || transparent ? { kind: "transparent" } : { kind: "solid", color: backgroundColor },
      padding: parsedPadding,
    };

    abortController.current?.abort();
    const controller = new AbortController();
    abortController.current = controller;
    setPending(true);
    setProgress(null);
    setFinished(false);
    setError(null);

    void onExport({
      snapshot: request.snapshot,
      layerIds: request.layerIds,
      format,
      settings,
      width: parsedWidth ?? undefined,
      height: parsedHeight ?? undefined,
      aspectLocked,
      scalePreset: exportScalePreset,
      padding: parsedPadding,
      scale: selectedScale,
      background: settings.background,
      suggestedName: request.suggestedName,
      suggestedDirectory: request.suggestedDirectory,
      signal: controller.signal,
      isCurrent: request.isCurrent,
      onProgress: (next) => {
        if (abortController.current === controller) {
          setProgress(next);
        }
      },
    })
      .then(async () => {
        setFinished(true);
        await new Promise((resolve) => setTimeout(resolve, EXPORT_DONE_HOLD_MS));
        onCancel();
      })
      .catch((exportError: unknown) => {
        if (exportError instanceof ExportCancellationError) {
          if (exportError.code === "stale") {
            setError(t("exportDialog.errors.stale"));

            return;
          }

          return;
        }

        if (exportError instanceof RasterExportValidationError) {
          setError(t(`exportDialog.errors.${exportError.messageKey}`, exportError.messageValues));

          return;
        }

        if (exportError instanceof SvgExportError) {
          const localizedKey = `exportDialog.errors.${exportError.code}`;

          setError(t(localizedKey, {
            defaultValue: t("exportDialog.errors.failed"),
          }));

          if (exportError.code === "unknown") {
            console.warn("[nosvg] export failed", exportError.message);
          }

          return;
        }

        if (exportError instanceof SubtreeExtractionError) {
          setError(t("exportDialog.errors.invalidSelection"));

          return;
        }

        console.warn("[nosvg] export failed with an unexpected error", exportError);
        setError(t("exportDialog.errors.failed"));
      })
      .finally(() => {
        if (abortController.current === controller) {
          abortController.current = null;
        }

        setPending(false);
      });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    submit();
  };

  const isRaster = format === "png" || isLayeredExportFormat(format);
  const title = t(request.layerIds.length === 0 ? "exportDialog.documentTitle" : "exportDialog.title");
  const description = t(request.layerIds.length === 0 ? "exportDialog.documentDescription" : "exportDialog.description", { names: targetName });

  const changeWidth = (next: string): void => {
    setWidth(next);
    const numeric = ExportDialogValues.parseOptionalPositive(next);

    if (aspectLocked && request.aspectRatio !== undefined && numeric !== null) {
      setHeight(ExportDialogValues.toInput(ExportDialogValues.linkedDimension(numeric / request.aspectRatio)));
    }
  };

  const changeHeight = (next: string): void => {
    setHeight(next);
    const numeric = ExportDialogValues.parseOptionalPositive(next);

    if (aspectLocked && request.aspectRatio !== undefined && numeric !== null) {
      setWidth(ExportDialogValues.toInput(ExportDialogValues.linkedDimension(numeric * request.aspectRatio)));
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <form className="flex flex-col" onSubmit={onSubmit}>
          <DialogHeader className="gap-1 border-b px-6 pt-5 pb-4">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="truncate" title={description}>{description}</DialogDescription>
          </DialogHeader>

          <fieldset className="flex flex-col gap-4 px-6 py-5" disabled={pending}>
            <div className="flex flex-col gap-2">
              <ExportFormatPicker value={format} onChange={setFormat} />
              {isLayeredExportFormat(format) && <p className="text-xs text-muted-foreground">{t("exportDialog.layeredExplanation")}</p>}
            </div>

            <div className="flex flex-col gap-1">
              {isRaster && (
                <>
                  <ExportSettingRow htmlFor="export-width" label={t("exportDialog.size")}>
                    <PrefixedField prefix="W">
                      <Input
                        id="export-width"
                        aria-label={t("exportDialog.width")}
                        className={NUMBER_INPUT_CLASS}
                        inputMode="decimal"
                        min={1}
                        placeholder={t("exportDialog.auto")}
                        step="any"
                        type="number"
                        value={width}
                        onChange={(event) => changeWidth(event.currentTarget.value)}
                      />
                    </PrefixedField>
                    <Toggle
                      aria-label={t("exportDialog.aspectLock")}
                      className="size-7 min-w-7 shrink-0 text-muted-foreground data-[state=on]:text-foreground"
                      pressed={aspectLocked}
                      size="sm"
                      title={t("exportDialog.keepAspect")}
                      onPressedChange={setAspectLocked}
                    >
                      {aspectLocked ? <Link2 aria-hidden="true" /> : <Unlink2 aria-hidden="true" />}
                    </Toggle>
                    <PrefixedField prefix="H">
                      <Input
                        aria-label={t("exportDialog.height")}
                        className={NUMBER_INPUT_CLASS}
                        inputMode="decimal"
                        min={1}
                        placeholder={t("exportDialog.auto")}
                        step="any"
                        type="number"
                        value={height}
                        onChange={(event) => changeHeight(event.currentTarget.value)}
                      />
                    </PrefixedField>
                  </ExportSettingRow>

                  <ExportSettingRow label={t("exportDialog.scalePreset")}>
                    <div aria-label={t("exportDialog.scalePreset")} className="grid h-7 min-w-0 flex-1 grid-cols-3 gap-0.5 rounded-md bg-muted p-0.5" role="group">
                      {(["1x", "2x", "custom"] as const).map((preset) => (
                        <SegmentButton
                          key={preset}
                          pressed={scalePreset === preset}
                          onClick={() => {
                            setScalePreset(preset);

                            if (preset !== "custom") {
                              setWidth("");
                              setHeight("");
                            }
                          }}
                        >
                          {preset === "custom" ? t("exportDialog.custom") : preset.replace("x", "×")}
                        </SegmentButton>
                      ))}
                    </div>
                    {scalePreset === "custom" && (
                      <div className="flex w-24 shrink-0">
                        <PrefixedField prefix="×">
                          <Input
                            aria-label={t("exportDialog.scale")}
                            className={NUMBER_INPUT_CLASS}
                            inputMode="decimal"
                            min={0.01}
                            step="any"
                            type="number"
                            value={scale}
                            onChange={(event) => setScale(event.currentTarget.value)}
                          />
                        </PrefixedField>
                      </div>
                    )}
                  </ExportSettingRow>
                </>
              )}

              {format === "png" && (
                <ExportSettingRow label={t("exportDialog.background")}>
                  <div aria-label={t("exportDialog.background")} className="grid h-7 min-w-0 flex-1 grid-cols-2 gap-0.5 rounded-md bg-muted p-0.5" role="group">
                    <SegmentButton pressed={transparent} onClick={() => setTransparent(true)}>
                      {t("exportDialog.transparent")}
                    </SegmentButton>
                    <SegmentButton pressed={!transparent} onClick={() => setTransparent(false)}>
                      {t("exportDialog.solid")}
                    </SegmentButton>
                  </div>
                  {!transparent && (
                    <Input
                      aria-label={t("exportDialog.solidBackground")}
                      className="h-7 w-24 shrink-0 cursor-pointer p-1"
                      type="color"
                      value={backgroundColor}
                      onChange={(event) => setBackgroundColor(event.currentTarget.value)}
                    />
                  )}
                </ExportSettingRow>
              )}

              <ExportSettingRow htmlFor="export-padding" label={t("exportDialog.padding")}>
                <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-input bg-background pr-2 pl-2.5 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
                  <Input
                    id="export-padding"
                    aria-label={t("exportDialog.padding")}
                    className={NUMBER_INPUT_CLASS}
                    inputMode="decimal"
                    min={0}
                    step="any"
                    type="number"
                    value={padding}
                    onChange={(event) => setPadding(event.currentTarget.value)}
                  />
                  <span aria-hidden="true" className="shrink-0 text-xs text-muted-foreground">{t("exportDialog.paddingUnit")}</span>
                </div>
              </ExportSettingRow>
            </div>

            {error !== null && (
              <p aria-live="polite" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
          </fieldset>

          <div className="flex flex-col gap-3 border-t bg-muted/30 px-6 py-4">
            {pending && <ExportProgressPanel finished={finished} progress={progress} />}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                {pending ? t("exportDialog.cancelRender") : t("exportDialog.cancel")}
              </Button>
              <Button className="min-w-28" data-testid="export-submit" disabled={pending} type="submit">
                {pending ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Download aria-hidden="true" />}
                {pending ? t("exportDialog.exporting") : t("exportDialog.export")}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
