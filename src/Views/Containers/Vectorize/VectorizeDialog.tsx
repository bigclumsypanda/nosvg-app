import { Bot, Layers, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Slider } from "@/Views/Components/Ui/slider";
import { Switch } from "@/Views/Components/Ui/switch";

import { useVectorizePreview } from "../../Hooks/Vectorize/useVectorizePreview";
import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";
import { ByteSizeLabel } from "../../Models/Files/ByteSizeLabel";
import type { VectorizeDialogProps } from "../../Models/Vectorize/Interfaces/VectorizeDialogProps";

export function VectorizeDialog({ target, vectorizer, activeFrameId, onClose, onImported, onAskAgent }: VectorizeDialogProps)
{
  const { t } = useTranslation("editor");
  const controller = useVectorizePreview({ target, vectorizer, activeFrameId });
  const { settings, change, preview } = controller;
  const name = target?.kind === "file" ? target.file.name : target?.name ?? "";
  const canImport = controller.ready;
  const [draftDetail, setDraftDetail] = useState(settings.detail);

  useEffect(() => {
    setDraftDetail(settings.detail);
  }, [settings.detail]);

  const importLayers = async (): Promise<void> => {
    const frameId = await controller.importLayers();

    if (frameId !== null) {
      onImported(frameId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const onControl = event.target instanceof HTMLButtonElement;

    if (event.key === "Enter" && !onControl && canImport) {
      event.preventDefault();
      void importLayers();
    }
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl" data-testid="vectorize-dialog" onKeyDown={onKeyDown}>
        <DialogHeader>
          <DialogTitle className="truncate">{t("vectorize.title", { name })}</DialogTitle>
          <DialogDescription>{t("vectorize.description")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <figure className="flex h-[42vh] items-center justify-center rounded-md border bg-muted/30 p-2">
            {controller.sourceUrl !== null && <img alt={t("vectorize.original")} className="max-h-full max-w-full object-contain" draggable={false} src={controller.sourceUrl} />}
          </figure>
          <figure className="relative flex h-[42vh] items-center justify-center rounded-md border bg-white p-2" data-testid="vectorize-preview">
            {controller.previewUrl !== null && <img alt={t("vectorize.result")} className="max-h-full max-w-full object-contain" draggable={false} src={controller.previewUrl} />}
            {controller.tracing && <LoaderCircle aria-label={t("vectorize.tracing")} className="absolute top-2 right-2 size-4 animate-spin text-muted-foreground" />}
          </figure>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="w-14 text-xs" id="vectorize-detail-label">{t("vectorize.detail")}</span>
            <Slider
              aria-labelledby="vectorize-detail-label"
              className="flex-1 py-1.5"
              data-testid="vectorize-detail"
              max={100}
              min={0}
              step={5}
              value={[Math.round(draftDetail * 100)]}
              onValueChange={([value]) => setDraftDetail((value ?? 50) / 100)}
              onValueCommit={([value]) => change({ detail: (value ?? 50) / 100 })}
            />
            <label className="flex items-center gap-1.5 text-xs">
              <Switch
                checked={settings.transparent}
                className={ENABLED_SWITCH_TONE}
                data-testid="vectorize-transparent"
                size="sm"
                onCheckedChange={(transparent) => change({ transparent })}
              />
              {t("vectorize.transparent")}
            </label>
          </div>
          <p className="flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground tabular-nums" data-testid="vectorize-stats" role="status">
            {controller.error !== null && (
              <span className="flex items-center gap-1.5 text-destructive">
                <TriangleAlert aria-hidden="true" className="size-3.5" />
                {controller.error}
              </span>
            )}
            {controller.error === null && preview !== null
              && t("vectorize.stats", {
                regions: preview.regions,
                size: ByteSizeLabel.format(preview.svgBytes),
                milliseconds: preview.milliseconds,
              })}
          </p>
        </div>
        <DialogFooter className="sm:justify-between">
          <Button
            variant="outline"
            onClick={() => {
              if (target !== null) {
                controller.prewarm();
                onAskAgent(target, settings);
              }
            }}
          >
            <Bot aria-hidden="true" />
            {t("vectorize.askAgent")}
          </Button>
          <Button data-testid="vectorize-import" disabled={!canImport} onClick={() => void importLayers()}>
            <Layers aria-hidden="true" />
            {t("vectorize.import")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
